# PenSync

Müəllimlər, memarlar, rəssamlar və dizaynerlər üçün rəqəmsal dərs lövhəsi: qələmlər, pozan, fonlar,
PDF, Word və şəkil açma, 2D və 3D fiqurlar, fənn kitabxanaları, test bankı, taymer, şəffaf ekran
və səsli video yazma.

| Platforma | Qovluq | Texnologiya |
|---|---|---|
| Proqramın özü | `pensync/www` | HTML/JS (Windows və Android eyni faylları işlədir) |
| Windows 10/11 | `pensync/desktop` | Electron, quraşdırma faylı (NSIS) |
| Android | `pensync/android` | Capacitor, APK |

## Hazır faylları yükləmək
**Releases** səhifəsində hər versiyanın Windows quraşdırma faylı (`PenSync_v…_Windows_Qurasdir.exe`)
və Android faylı (`PenSync_v…_Android.apk`) var. Dəyişikliklər: [pensync/DEYISIKLIKLER.md](pensync/DEYISIKLIKLER.md).

## Yeni versiya
1. `pensync/VERSION` faylında nömrəni artırın və `pensync/DEYISIKLIKLER.md`-yə yazın.
2. GitHub-da **Actions → PenSync yığımı → Run workflow**, «Faylları Releases səhifəsinə qoy» seçin.

## Köhnə PenSync v9
Əvvəlki PenSync v9 (C#/WPF və Android) kodu `pensync-v9` budağındadır. Yeni PenSync Windows-da v9-un
yerinə quraşdırılır, Android-də onun proqram adını (`az.pensync.app`) götürür.
