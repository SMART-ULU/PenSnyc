# PenSync 10 (yeni lövhə)

Müəllimlər, memarlar, rəssamlar və dizaynerlər üçün rəqəmsal dərs lövhəsi. Köhnə PenSync v9-a toxunmur, ayrıca qovluqda yaşayır.

| Qovluq | Nədir |
|---|---|
| `www` | Proqramın özü (HTML/JS). Windows və Android eyni faylları işlədir |
| `desktop` | Windows proqramı (Electron): quraşdırma faylı, şəffaf ekran rejimi |
| `android` | Android proqramı (Capacitor): APK |

## Hazır faylları yükləmək
GitHub-da **Actions** → **PenSync 10 (yeni lövhə) yığımı** → son uğurlu yığım → **Artifacts**:
`PenSync_v10_Windows_Qurasdir` və `PenSync_v10_Android`.

Windows proqramı `%LOCALAPPDATA%\Programs\PenSync10` qovluğuna quraşdırılır, köhnə PenSync v9 öz yerində qalır.
APK sınaq (debug) imzası ilə yığılır: telefona birbaşa qurmaq üçündür, Play Store üçün ayrıca imza lazımdır.
