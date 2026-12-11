"""Generate Oakland's daily sunset UTC offsets using NOAA solar equations."""
from datetime import date, timedelta
from math import acos, asin, cos, degrees, radians, sin, tan
from pathlib import Path
import json

LATITUDE = radians(37.8044)
LONGITUDE = -122.2712
ZENITH = radians(90.833)
FIRST_YEAR = 2026
LAST_YEAR = 2076


def sunset_seconds(day):
    # Julian centuries from J2000. Evaluate solar position at the event itself.
    julian_day = 2440587.5 + (day - date(1970, 1, 1)).days
    minute = 1500
    for _ in range(4):
        t = (julian_day + minute / 1440 - 2451545) / 36525
        longitude = radians((280.46646 + t * (36000.76983 + t * 0.0003032)) % 360)
        anomaly = radians(357.52911 + t * (35999.05029 - 0.0001537 * t))
        eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
        correction = (sin(anomaly) * (1.914602 - t * (0.004817 + t * 0.000014))
                      + sin(2 * anomaly) * (0.019993 - 0.000101 * t)
                      + sin(3 * anomaly) * 0.000289)
        omega = radians(125.04 - 1934.136 * t)
        apparent = longitude + radians(correction - 0.00569 - 0.00478 * sin(omega))
        obliquity = radians(23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - 0.001813 * t))) / 60) / 60
                            + 0.00256 * cos(omega))
        declination = asin(sin(obliquity) * sin(apparent))
        y = tan(obliquity / 2) ** 2
        equation = 4 * degrees(y * sin(2 * longitude) - 2 * eccentricity * sin(anomaly)
                   + 4 * eccentricity * y * sin(anomaly) * cos(2 * longitude)
                   - 0.5 * y * y * sin(4 * longitude)
                   - 1.25 * eccentricity ** 2 * sin(2 * anomaly))
        hour_angle = acos((cos(ZENITH) - sin(LATITUDE) * sin(declination))
                          / (cos(LATITUDE) * cos(declination)))
        minute = 720 - 4 * LONGITUDE - equation + 4 * degrees(hour_angle)
    return round(minute * 60)


def main():
    years = {}
    for year in range(FIRST_YEAR, LAST_YEAR + 1):
        start = date(year, 1, 1)
        days = (date(year + 1, 1, 1) - start).days
        years[year] = [sunset_seconds(start + timedelta(days=index)) for index in range(days)]
    target = Path(__file__).resolve().parents[1] / "assets" / "sunsets.js"
    target.write_text("window.OAKLAND_SUNSETS = " + json.dumps(years, separators=(",", ":")) + ";\n")


if __name__ == "__main__":
    main()
