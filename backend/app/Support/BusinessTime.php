<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Day/week/month boundaries in the shop's timezone (config pos.timezone),
 * converted to the application timezone (UTC) for database queries.
 */
class BusinessTime
{
    public static function timezone(): string
    {
        return config('pos.timezone');
    }

    public static function now(): CarbonImmutable
    {
        return CarbonImmutable::now(self::timezone());
    }

    /** Parse a Y-m-d date as the start of that day in the business timezone. */
    public static function parseDate(?string $date): CarbonImmutable
    {
        if ($date === null || $date === '') {
            return self::now()->startOfDay();
        }

        return CarbonImmutable::createFromFormat('Y-m-d', $date, self::timezone())->startOfDay();
    }

    /**
     * @return array{0: CarbonImmutable, 1: CarbonImmutable} [start, end] in the app timezone
     */
    public static function range(CarbonImmutable $start, CarbonImmutable $end): array
    {
        $appTz = config('app.timezone');

        return [$start->setTimezone($appTz), $end->setTimezone($appTz)];
    }

    /** @return array{0: CarbonImmutable, 1: CarbonImmutable} */
    public static function dayRange(CarbonImmutable $day): array
    {
        $day = $day->setTimezone(self::timezone());

        return self::range($day->startOfDay(), $day->endOfDay());
    }

    /**
     * @param  'day'|'week'|'month'|'all'  $period  week starts on Monday
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}|null  null means "all time"
     */
    public static function periodRange(string $period): ?array
    {
        $now = self::now();

        return match ($period) {
            'day' => self::range($now->startOfDay(), $now->endOfDay()),
            'week' => self::range($now->startOfWeek(), $now->endOfWeek()),
            'month' => self::range($now->startOfMonth(), $now->endOfMonth()),
            default => null,
        };
    }

    public static function toBusiness(\DateTimeInterface $date): CarbonImmutable
    {
        return CarbonImmutable::instance($date)->setTimezone(self::timezone());
    }
}
