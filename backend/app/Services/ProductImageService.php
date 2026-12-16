<?php

namespace App\Services;

use CloudinaryLabs\CloudinaryLaravel\Facades\Cloudinary;
use Illuminate\Http\UploadedFile;

class ProductImageService
{
    public function __construct(private readonly GetPublicImageId $publicIds)
    {
    }

    /** Upload to Cloudinary and return the secure URL. */
    public function upload(UploadedFile $file): string
    {
        $result = Cloudinary::uploadApi()->upload($file->getRealPath(), [
            'folder' => 'products',
        ]);

        return $result['secure_url'];
    }

    public function destroy(?string $url): void
    {
        $publicId = $this->publicIds->getPublicImageId($url);

        if (! $publicId) {
            return;
        }

        Cloudinary::uploadApi()->destroy($publicId, ['invalidate' => true]);
    }
}
