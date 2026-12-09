<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

class LandingImageService
{
    public const ALLOWED_MIMES = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];

    /**
     * Valida, redimensiona (se necessário) e otimiza uma imagem JPG, PNG ou WebP via GD,
     * preservando transparência em PNG/WebP e removendo metadados/EXIF.
     *
     * @return array{
     *   path: string,
     *   url: string,
     *   filename: string,
     *   mime_type: string,
     *   extension: string,
     *   size_bytes: int,
     *   original_size_bytes: int,
     *   width: int,
     *   height: int
     * }
     */
    public function processAndStore(UploadedFile $file, string $categoria = 'geral'): array
    {
        $raw = file_get_contents($file->getRealPath());
        if ($raw === false || $raw === '') {
            throw new InvalidArgumentException('Não foi possível ler o arquivo de imagem.');
        }

        $originalSize = strlen($raw);
        $info = @getimagesizefromstring($raw);
        if ($info === false || empty($info[0]) || empty($info[1]) || empty($info['mime'])) {
            throw new InvalidArgumentException('Arquivo inválido. Envie uma imagem JPG, PNG ou WebP válida.');
        }

        $mime = strtolower((string) $info['mime']);
        if (!isset(self::ALLOWED_MIMES[$mime])) {
            throw new InvalidArgumentException('Formato não suportado. Utilize apenas JPG, PNG ou WebP.');
        }

        $origW = (int) $info[0];
        $origH = (int) $info[1];

        $maxDim = match ($categoria) {
            'banner'    => 1920,
            'categoria' => 1080,
            'favicon'   => 512,
            'branding'  => 1200,
            default     => 1600,
        };

        $src = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($file->getRealPath()),
            'image/png'  => @imagecreatefrompng($file->getRealPath()),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($file->getRealPath()) : false,
            default      => false,
        };

        if (!$src) {
            throw new InvalidArgumentException('Falha ao decodificar a imagem enviada.');
        }

        // Corrige orientação EXIF em JPEGs de celular
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            $exif = @exif_read_data($file->getRealPath());
            $orientation = $exif['Orientation'] ?? 1;
            $src = match ($orientation) {
                3 => imagerotate($src, 180, 0),
                6 => imagerotate($src, -90, 0),
                8 => imagerotate($src, 90, 0),
                default => $src,
            };
            $origW = imagesx($src);
            $origH = imagesy($src);
        }

        $targetW = $origW;
        $targetH = $origH;

        if ($origW > $maxDim || $origH > $maxDim) {
            if ($origW >= $origH) {
                $targetW = $maxDim;
                $targetH = max(1, (int) round(($origH * $maxDim) / $origW));
            } else {
                $targetH = $maxDim;
                $targetW = max(1, (int) round(($origW * $maxDim) / $origH));
            }
        }

        $dst = imagecreatetruecolor($targetW, $targetH);
        if (!$dst) {
            imagedestroy($src);
            throw new InvalidArgumentException('Erro interno ao processar a imagem.');
        }

        // Preserva transparência para PNG e WebP
        if ($mime === 'image/png' || $mime === 'image/webp') {
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            $transparent = imagecolorallocatealpha($dst, 0, 0, 0, 127);
            imagefilledrectangle($dst, 0, 0, $targetW, $targetH, $transparent);
        }

        imagecopyresampled($dst, $src, 0, 0, 0, 0, $targetW, $targetH, $origW, $origH);
        imagedestroy($src);

        // Converte imagens muito pesadas sem transparência ou re-encoda no formato otimizado
        $ext = self::ALLOWED_MIMES[$mime];
        $outMime = $mime;

        ob_start();
        if ($mime === 'image/jpeg') {
            imageinterlace($dst, true);
            imagejpeg($dst, null, 84);
        } elseif ($mime === 'image/png') {
            imagepng($dst, null, 7);
        } elseif ($mime === 'image/webp' && function_exists('imagewebp')) {
            imagewebp($dst, null, 84);
        } else {
            imagepng($dst, null, 7);
            $ext = 'png';
            $outMime = 'image/png';
        }
        $optimizedBytes = ob_get_clean();
        imagedestroy($dst);

        if ($optimizedBytes === false || $optimizedBytes === '') {
            throw new InvalidArgumentException('Falha ao otimizar a imagem.');
        }

        // Se o arquivo re-encodado ficou maior e não houve redimensionamento nem risco de EXIF em PNG/WebP,
        // mantém o menor apenas se for seguro — porém manter o re-encode GD remove payloads ocultos e EXIF.
        $filename = Str::uuid()->toString() . '.' . $ext;
        $path = 'landing/midias/' . $filename;
        $disk = $this->resolveDisk();

        Storage::disk($disk)->put($path, $optimizedBytes, ['visibility' => 'public']);

        $url = $disk === 'public'
            ? '/storage/' . ltrim($path, '/')
            : Storage::disk($disk)->url($path);

        return [
            'path'                => $path,
            'url'                 => $url,
            'filename'            => $filename,
            'mime_type'           => $outMime,
            'extension'           => $ext,
            'size_bytes'          => strlen($optimizedBytes),
            'original_size_bytes' => $originalSize,
            'width'               => $targetW,
            'height'              => $targetH,
        ];
    }

    public function deletePath(?string $path): void
    {
        if (!$path) {
            return;
        }
        $disk = $this->resolveDisk();
        if (Storage::disk($disk)->exists($path)) {
            Storage::disk($disk)->delete($path);
        }
    }

    public function resolveDisk(): string
    {
        return in_array(config('filesystems.default'), ['r2', 's3'], true)
            ? config('filesystems.default')
            : 'public';
    }
}

