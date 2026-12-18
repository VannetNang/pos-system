<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Laravel\Sanctum\PersonalAccessToken;

class UserController extends Controller
{
    // ---------------------------------------------------------------
    // Session (any authenticated user)
    // ---------------------------------------------------------------

    public function login(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required'],
        ]);

        $user = User::where('email', $fields['email'])->first();

        if (! $user || ! Hash::check($fields['password'], $user->password)) {
            // `error` is kept next to `message` for older clients.
            return response()->json([
                'status' => 'error',
                'error' => 'Incorrect credential information!',
                'message' => 'Incorrect credential information!',
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'status' => 'error',
                'code' => 'ACCOUNT_DEACTIVATED',
                'error' => 'This account has been deactivated. Contact an administrator.',
                'message' => 'This account has been deactivated. Contact an administrator.',
            ], 403);
        }

        $token = $user->createToken($user->name)->plainTextToken;

        return response()->json([
            'status' => 'success',
            'message' => "Hello {$user->name}, you are now logged in.",
            'data' => [
                'user' => (new UserResource($user))->resolve(),
                'token' => $token,
            ],
        ], 200);
    }

    /** GET /user: the bare user object (no envelope), used for session checks. */
    public function me(Request $request): JsonResponse
    {
        return response()->json((new UserResource($request->user()))->resolve());
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()->currentAccessToken();

        // Only revoke THIS device's token. (Tests/SPA sessions use a transient token.)
        if ($token instanceof PersonalAccessToken) {
            $token->delete();
        }

        return $this->ok([], 'You have been logged out.');
    }

    // ---------------------------------------------------------------
    // Staff management (admin only: enforced by the `admin` middleware)
    // ---------------------------------------------------------------

    /** GET /users?role=staff|admin|all&is_active=&search=&sort=orders|revenue&per_page= */
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'role' => ['nullable', 'in:staff,admin,all'],
            'is_active' => ['nullable', 'boolean'],
            'search' => ['nullable', 'string', 'max:100'],
            'sort' => ['nullable', 'in:orders,revenue'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $role = $request->input('role', 'staff');

        $users = User::query()
            ->when($role !== 'all', fn ($q) => $q->where('role', $role))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')))
            ->when($request->filled('search'), function ($q) use ($request) {
                $like = '%' . trim($request->input('search')) . '%';
                $q->where(fn ($w) => $w->where('name', 'like', $like)->orWhere('email', 'like', $like));
            })
            ->withCount(['orders as completed_orders_count' => fn ($q) => $q->where('status', 'completed')])
            ->withSum(['orders as completed_revenue' => fn ($q) => $q->where('status', 'completed')], 'total_price')
            ->when($request->input('sort') === 'orders', fn ($q) => $q->orderByDesc('completed_orders_count')->orderByDesc('id'))
            ->when($request->input('sort') === 'revenue', fn ($q) => $q->orderByDesc('completed_revenue')->orderByDesc('id'))
            ->when(! $request->filled('sort'), fn ($q) => $q->latest('id'))
            ->paginate($request->integer('per_page', 20));

        return $this->ok([
            'users' => UserResource::collection($users->items())->resolve(),
            'pagination' => $this->pagination($users),
        ], 'Users retrieved successfully.');
    }

    /** POST /users (alias: POST /user/register). Creates a staff/admin account. */
    public function store(Request $request): JsonResponse
    {
        $fields = $request->validate([
            'name' => ['required', 'string', 'min:2', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'confirmed', Password::min(8)],
            'role' => ['nullable', 'in:admin,staff'],
        ]);

        $user = User::create([
            'name' => $fields['name'],
            'email' => $fields['email'],
            'password' => $fields['password'],
            'role' => $fields['role'] ?? 'staff',
            'is_active' => true,
        ]);

        return $this->ok([
            'user' => (new UserResource($user))->resolve(),
        ], "Account for {$user->name} has been created.", 201);
    }

    /** PATCH /users/{user}: name, email, role, is_active */
    public function update(Request $request, User $user): JsonResponse
    {
        $fields = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:255'],
            'email' => ['sometimes', 'required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['sometimes', 'required', 'in:admin,staff'],
            'is_active' => ['sometimes', 'required', 'boolean'],
        ]);

        $isSelf = $request->user()->id === $user->id;

        if ($isSelf && (
            (array_key_exists('is_active', $fields) && ! $fields['is_active'])
            || (array_key_exists('role', $fields) && $fields['role'] !== 'admin')
        )) {
            return $this->fail('You cannot deactivate or demote your own account.', 403, 'SELF_PROTECTION');
        }

        $user->update($fields);

        // Deactivating signs the person out everywhere immediately.
        if (array_key_exists('is_active', $fields) && ! $fields['is_active']) {
            $user->tokens()->delete();
        }

        return $this->ok([
            'user' => (new UserResource($user->refresh()))->resolve(),
        ], 'Account updated successfully.');
    }

    /** POST /users/{user}/reset-password */
    public function resetPassword(Request $request, User $user): JsonResponse
    {
        $fields = $request->validate([
            'password' => ['required', 'confirmed', Password::min(8)],
        ]);

        $user->update(['password' => $fields['password']]);

        // Sign every other session out; keep the admin's own current one.
        $current = $request->user()->id === $user->id ? $request->user()->currentAccessToken() : null;

        $user->tokens()
            ->when($current instanceof PersonalAccessToken, fn ($q) => $q->where('id', '!=', $current->id))
            ->delete();

        return $this->ok([], 'Password has been reset.');
    }

    /**
     * DELETE /users/{user} (alias: DELETE /user/{id}).
     * Only accounts with no order history can be deleted; everyone else must be
     * deactivated so sales records are never lost.
     */
    public function destroy(Request $request, User $user): JsonResponse
    {
        if ($request->user()->id === $user->id) {
            return $this->fail('Security check: You cannot delete your own administrator account.', 403, 'SELF_PROTECTION');
        }

        if ($user->orders()->exists()) {
            return $this->fail(
                "{$user->name} has order history and cannot be deleted. Deactivate the account instead.",
                409,
                'USER_HAS_ORDERS',
            );
        }

        $user->tokens()->delete();
        $user->delete();

        return $this->ok([], "Staff member '{$user->name}' was successfully removed from the system.");
    }
}
