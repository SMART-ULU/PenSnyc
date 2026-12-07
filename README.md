# PenSync v9.7.4

Müəllimlər üçün interaktiv ekran lövhəsi: ekranın üstündə qələmlə yazmaq, 2D/3D fiqurlar
(bucaqlar avtomatik), xətkeş, fənn simvolları, səsli video izah, əl yazısını çap mətninə çevirmək.

| Platforma | Qovluq | Texnologiya |
|---|---|---|
| Windows 10/11 | `windows/PenSync` | C# / WPF (.NET 8), tək `PenSync.exe` |
| Android | `android` | HTML/JS + Capacitor 8 |
| iPhone / brauzer | `android/www` | eyni veb versiya (PWA) |

## Ən son versiyanı yükləmək
**https://github.com/SMART-ULU/PenSnyc/releases/latest** — GitHub hesabı lazım deyil:
`PenSync_vX.Y.Z_Windows.zip`, `PenSync_vX.Y.Z_Android.apk`, `PenSync_vX.Y.Z_Web.zip`.

`main`-ə yeni versiya düşəndə (VERSION faylı dəyişəndə) GitHub Actions teqi və Release-i özü yaradır.
Proqramdakı "🔄 Yeniləməni yoxla" da bu səhifəyə baxır.

## Versiya
Versiya tək yerdə — `VERSION` faylında saxlanır. Hər təkmilləşdirmədən sonra artırılır:
```
node scripts/bump-version.js patch     # düzəliş: 9.4.0 → 9.4.1
node scripts/bump-version.js minor     # yeni funksiya: 9.4.0 → 9.5.0
```
Skript versiyanı Android, Windows və sənədlərdə birdən yeniləyir; `docs/DEYISIKLIKLER.txt`-ə qeyd əlavə edin.
CI versiyalar uyğun gəlməsə yığımı dayandırır.

İstifadə təlimatı: [docs/OXU_MENI.txt](docs/OXU_MENI.txt) · Dəyişikliklər: [docs/DEYISIKLIKLER.txt](docs/DEYISIKLIKLER.txt)

## Özünüz yığmaq
Windows (Windows-da, .NET 8 SDK ilə):
```
dotnet publish windows/PenSync/PenSync.csproj -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -p:EnableCompressionInSingleFile=true -o out
```
Android: `android/APK_Yarat.bat` (Node.js + Android Studio lazımdır).

## Kodun quruluşu (Windows)
- `Program.cs` — tək nüsxə, ikinci açılışdan siqnal, xəta jurnalı
- `AppController.cs` — pəncərələr, alətlər, saxla/aç, video, qısa yollar
- `Board.cs` — InkCanvas, səhifələr, geri al, pozan, mətn, fiqur jestləri
- `ShapeElement.cs` — 2D/3D fiqurlar və bucaqlar
- `Toolbar.cs` — alətlər paneli; `Windows.cs` — lövhə, xətkeş, simcə, taskbar, ekran kəsmə
- `Recorder.cs` — MP4 (Media Foundation H.264 + AAC) / AVI; `Handwriting.cs` — əl yazısı tanıma
- `ProjectFile.cs` — `.pensync` (ZIP: manifest.json + ISF + şəkillər)

## Tərcümələr
İnterfeys mətnləri `i18n/i18n.json` faylındadır (açar — Azərbaycanca mətn, dəyərlər — `en`, `ru`).
Windows bu faylı proqrama daxil edir; Android üçün `cd android && node scripts/gen-i18n.js` işə salın.

## Üçüncü tərəf kitabxanaları
- [pdf.js](https://github.com/mozilla/pdf.js) (Apache-2.0) — Android/veb PDF idxalı
- [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT) — Android/veb QR kod
- [QRCoder](https://github.com/codebude/QRCoder) (MIT) — Windows QR kod
