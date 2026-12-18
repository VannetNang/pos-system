<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(): void
    {
        // Override these in .env (ADMIN_EMAIL / ADMIN_PASSWORD) before seeding a real server.
        User::updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'Boing@gmail.com')],
            [
                'name' => env('ADMIN_NAME', 'Super Boing'),
                'role' => 'admin',
                'is_active' => true,
                'password' => Hash::make(env('ADMIN_PASSWORD', 'password')),
            ]
        );

        // Demo cashier for the login screen's "Staff" shortcut. Never created in production.
        if (! app()->environment('production')) {
            User::updateOrCreate(
                ['email' => 'cashier@example.com'],
                [
                    'name' => 'Demo Cashier',
                    'role' => 'staff',
                    'is_active' => true,
                    'password' => Hash::make('password'),
                ]
            );
        }

        $this->call([
            SettingSeeder::class,
            CategorySeeder::class,
            ProductSeeder::class,
        ]);
    }
}
