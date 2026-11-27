using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Media.Imaging;

namespace PenSync
{
    /// <summary>PDF və PowerPoint faylını səhifə şəkillərinə çevirir (hər səhifə ayrıca lövhə səhifəsi olur).</summary>
    public static class Importer
    {
        public sealed class PageImage
        {
            public byte[] Bytes;
            public BitmapSource Bitmap;
        }

        /// <summary>PDF səhifələrini Windows-un daxili PDF mühərriki ilə şəkil kimi çəkir.</summary>
        public static async Task<List<PageImage>> RenderPdfAsync(string path, IProgress<(int, int)> progress, int maxPages = 300)
        {
            var file = await Windows.Storage.StorageFile.GetFileFromPathAsync(Path.GetFullPath(path));
            var doc = await Windows.Data.Pdf.PdfDocument.LoadFromFileAsync(file);
            int n = (int)Math.Min(doc.PageCount, (uint)maxPages);
            var list = new List<PageImage>();
            for (uint i = 0; i < n; i++)
            {
                progress?.Report(((int)i + 1, n));
                using var page = doc.GetPage(i);
                var opts = new Windows.Data.Pdf.PdfPageRenderOptions
                {
                    DestinationWidth = (uint)Math.Clamp(page.Size.Width * 2, 800, 2000),
                    BitmapEncoderId = Windows.Graphics.Imaging.BitmapEncoder.PngEncoderId
                };
                using var ras = new Windows.Storage.Streams.InMemoryRandomAccessStream();
                await page.RenderToStreamAsync(ras, opts);
                byte[] bytes;
                using (var s = ras.AsStreamForRead())
                using (var ms = new MemoryStream()) { s.CopyTo(ms); bytes = ms.ToArray(); }
                var bmp = new BitmapImage();
                bmp.BeginInit();
                bmp.CacheOption = BitmapCacheOption.OnLoad;
                bmp.StreamSource = new MemoryStream(bytes);
                bmp.EndInit();
                bmp.Freeze();
                list.Add(new PageImage { Bytes = bytes, Bitmap = bmp });
            }
            return list;
        }

        /// <summary>PowerPoint faylını PDF-ə çevirir: əvvəlcə PowerPoint (quraşdırılıbsa), sonra LibreOffice.</summary>
        public static async Task<string> PresentationToPdfAsync(string path)
        {
            string outDir = Path.Combine(Path.GetTempPath(), "PenSync_pptx_" + Guid.NewGuid().ToString("N"));
            Directory.CreateDirectory(outDir);
            string pdf = Path.Combine(outDir, Path.GetFileNameWithoutExtension(path) + ".pdf");

            // 1) Microsoft PowerPoint (COM)
            var t = Type.GetTypeFromProgID("PowerPoint.Application");
            if (t != null)
            {
                Exception err = null;
                var th = new Thread(() =>
                {
                    dynamic app = null;
                    bool created = false;
                    try
                    {
                        app = Activator.CreateInstance(t);
                        created = true;
                        // Open(FileName, ReadOnly = msoTrue, Untitled = msoFalse, WithWindow = msoFalse)
                        dynamic pres = app.Presentations.Open(Path.GetFullPath(path), -1, 0, 0);
                        pres.SaveAs(pdf, 32); // ppSaveAsPDF
                        pres.Close();
                    }
                    catch (Exception ex) { err = ex; }
                    finally
                    {
                        try { if (created && app != null && app.Presentations.Count == 0) app.Quit(); } catch { }
                    }
                });
                th.SetApartmentState(ApartmentState.STA);
                th.Start();
                await Task.Run(() => th.Join(TimeSpan.FromMinutes(3)));
                if (File.Exists(pdf)) return pdf;
                if (err != null) Log.Error("PowerPoint", err);
            }

            // 2) LibreOffice
            string soffice = new[]
            {
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "LibreOffice", "program", "soffice.exe"),
                Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "LibreOffice", "program", "soffice.exe"),
            }.FirstOrDefault(File.Exists);
            if (soffice != null)
            {
                var psi = new ProcessStartInfo(soffice, $"--headless --convert-to pdf --outdir \"{outDir}\" \"{Path.GetFullPath(path)}\"")
                { UseShellExecute = false, CreateNoWindow = true };
                using var p = Process.Start(psi);
                await Task.Run(() => p.WaitForExit(180000));
                if (File.Exists(pdf)) return pdf;
            }
            return null;
        }
    }
}
