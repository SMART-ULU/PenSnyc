# PenSync (proqramın qovluğu)

Müəllimlər, memarlar, rəssamlar və dizaynerlər üçün rəqəmsal dərs lövhəsi. Köhnə PenSync v9-un yerini tutur.

| Qovluq | Nədir |
|---|---|
| `www` | Proqramın özü (HTML/JS). Windows və Android eyni faylları işlədir |
| `desktop` | Windows proqramı (Electron): quraşdırma faylı, şəffaf ekran rejimi |
| `android` | Android proqramı (Capacitor): APK |

## Hazır faylları yükləmək
GitHub-da **Actions** → **PenSync yığımı** → son uğurlu yığım → **Artifacts**:
`PenSync_Windows_Qurasdir` və `PenSync_Android`.

Versiya nömrəsi `VERSION` faylındadır: yeni versiya üçün onu artırın və `DEYISIKLIKLER.md`-yə yazın.

Windows proqramı `%LOCALAPPDATA%\Programs\PenSync` qovluğuna, köhnə v9-un yerinə quraşdırılır.
APK sınaq (debug) imzası ilə yığılır: telefona birbaşa qurmaq üçündür, Play Store üçün ayrıca imza lazımdır.
