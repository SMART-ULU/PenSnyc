using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Media;
using System.Windows.Media.Imaging;

namespace PenSync
{
    /// <summary>
    /// Ekran + mikrofon qeydi. Ayrı fon axınında işləyir ki, qələm ləngiməsin.
    /// Əvvəlcə Windows Media Foundation ilə MP4 (H.264 + AAC), alınmasa AVI (MJPEG, səssiz).
    /// </summary>
    public sealed class ScreenRecorder
    {
        private readonly Native.RECT _src;
        private readonly bool _wantMic, _cursor;
        private readonly int _outW, _outH, _fps = 15;
        private string _path;
        private Thread _thread;
        private volatile bool _running;
        private readonly ManualResetEventSlim _ready = new ManualResetEventSlim(false);
        private Exception _initError;

        private readonly Stopwatch _clock = new Stopwatch();
        private readonly object _timeLock = new object();
        private TimeSpan _pausedTotal = TimeSpan.Zero;
        private DateTime? _pauseStart;

        public bool HasAudio { get; private set; }
        public bool Paused { get; private set; }
        public Exception Failed { get; private set; }

        public ScreenRecorder(string mp4Path, Native.RECT screenRect, bool microphone, bool cursor)
        {
            _path = mp4Path;
            _src = screenRect;
            _wantMic = microphone;
            _cursor = cursor;
            // Böyük ekranlarda (2K/4K) faylı yüngül saxlamaq üçün 1920-yə qədər kiçildirik
            double k = Math.Min(1.0, 1920.0 / Math.Max(1, screenRect.Width));
            _outW = Math.Max(2, (int)(screenRect.Width * k) & ~1);
            _outH = Math.Max(2, (int)(screenRect.Height * k) & ~1);
        }

        public TimeSpan Elapsed
        {
            get
            {
                lock (_timeLock)
                {
                    var p = _pausedTotal + (_pauseStart.HasValue ? DateTime.UtcNow - _pauseStart.Value : TimeSpan.Zero);
                    var e = _clock.Elapsed - p;
                    return e < TimeSpan.Zero ? TimeSpan.Zero : e;
                }
            }
        }

        public void SetPaused(bool p)
        {
            lock (_timeLock)
            {
                if (p == Paused) return;
                Paused = p;
                if (p) _pauseStart = DateTime.UtcNow;
                else if (_pauseStart.HasValue) { _pausedTotal += DateTime.UtcNow - _pauseStart.Value; _pauseStart = null; }
            }
        }

        public void Start()
        {
            _running = true;
            _thread = new Thread(Run) { IsBackground = true, Name = "PenSync recorder", Priority = ThreadPriority.AboveNormal };
            _thread.SetApartmentState(ApartmentState.MTA);
            _thread.Start();
            _ready.Wait(TimeSpan.FromSeconds(15));
            if (_initError != null) { _running = false; throw _initError; }
        }

        /// <summary>Qeydi dayandırır, faylı tamamlayır və onun yolunu qaytarır.</summary>
        public string Stop()
        {
            _running = false;
            _thread?.Join(TimeSpan.FromSeconds(30));
            return _path;
        }

        private interface IFrameSink : IDisposable
        {
            void WriteVideo(byte[] bgra, long timeHns, long durHns);
            void WriteAudio(byte[] pcm, long timeHns, long durHns);
        }

        private void Run()
        {
            IFrameSink sink = null;
            MicCapture mic = null;
            ScreenGrabber grab = null;
            try
            {
                try
                {
                    if (_wantMic)
                    {
                        mic = MicCapture.TryOpen();
                    }
                    try
                    {
                        sink = new Mp4Sink(_path, _outW, _outH, _fps, mic != null);
                        HasAudio = mic != null;
                    }
                    catch (Exception mfEx) when (mic != null)
                    {
                        // Səs kodlayıcısı alınmadı — səssiz MP4 cəhd et
                        Log.Error("MP4 + səs (səssiz MP4-ə keçir)", mfEx);
                        mic.Dispose(); mic = null; HasAudio = false;
                        sink = null;
                    }
                    if (sink == null)
                    {
                        try { sink = new Mp4Sink(_path, _outW, _outH, _fps, false); }
                        catch (Exception mfEx)
                        {
                            Log.Error("MP4 encoder (AVI-yə keçir)", mfEx);
                            mic?.Dispose(); mic = null; HasAudio = false;
                            try { if (File.Exists(_path) && new FileInfo(_path).Length == 0) File.Delete(_path); } catch { }
                            _path = Path.ChangeExtension(_path, ".avi");
                            sink = new AviSink(_path, _outW, _outH, _fps);
                        }
                    }
                    grab = new ScreenGrabber(_outW, _outH);
                }
                catch (Exception ex) { _initError = ex; return; }
                finally { _ready.Set(); }

                _clock.Start();
                mic?.Start();
                long frameDur = 10_000_000L / _fps;
                long lastVideo = -1;
                long audioTime = 0;
                long nextFrame = 0;

                while (_running)
                {
                    // Səs
                    if (mic != null)
                    {
                        mic.Paused = Paused;
                        var pcm = mic.DequeueAll();
                        if (pcm != null && pcm.Length > 0)
                        {
                            long dur = pcm.Length / 2 * 10_000_000L / MicCapture.Rate;
                            sink.WriteAudio(pcm, audioTime, dur);
                            audioTime += dur;
                        }
                    }

                    long now = Elapsed.Ticks; // 100 ns vahidləri
                    if (!Paused && now >= nextFrame)
                    {
                        grab.Grab(_src, _outW, _outH, _cursor);
                        long t = Math.Max(now, lastVideo + 1);
                        sink.WriteVideo(grab.Bits, t, frameDur);
                        lastVideo = t;
                        nextFrame = (now / frameDur + 1) * frameDur;
                    }
                    Thread.Sleep(Paused ? 40 : 5);
                }

                if (mic != null)
                {
                    mic.Stop();
                    var rest = mic.DequeueAll();
                    if (rest != null && rest.Length > 0) sink.WriteAudio(rest, audioTime, rest.Length / 2 * 10_000_000L / MicCapture.Rate);
                }
            }
            catch (Exception ex)
            {
                Failed = ex;
                Log.Error("Recorder", ex);
            }
            finally
            {
                try { mic?.Dispose(); } catch { }
                try { grab?.Dispose(); } catch { }
                try { sink?.Dispose(); } catch (Exception ex) { Log.Error("Recorder finalize", ex); }
                _clock.Stop();
            }
        }

        // ==================================================================
        // Media Foundation MP4 (H.264 + AAC)
        // ==================================================================
        private sealed class Mp4Sink : IFrameSink
        {
            private IMFSinkWriter _w;
            private readonly int _video, _audio = -1;
            private readonly int _width, _height;
            private bool _started;

            public Mp4Sink(string path, int width, int height, int fps, bool audio)
            {
                _width = width; _height = height;
                MF.MFStartup(0x00020070, 0);
                _started = true;
                try { Init(path, width, height, fps, audio, ref _video, ref _audio); }
                catch
                {
                    if (_w != null) { try { Marshal.ReleaseComObject(_w); } catch { } _w = null; }
                    MF.MFShutdown(); _started = false;
                    throw;
                }
            }

            private void Init(string path, int width, int height, int fps, bool audio, ref int _video, ref int _audio)
            {
                MF.MFCreateAttributes(out IMFAttributes attr, 2);
                attr.SetUINT32(MF.MF_READWRITE_ENABLE_HARDWARE_TRANSFORMS, 1);
                MF.MFCreateSinkWriterFromURL(path, IntPtr.Zero, attr, out _w);

                MF.MFCreateMediaType(out IMFMediaType vOut);
                vOut.SetGUID(MF.MF_MT_MAJOR_TYPE, MF.MFMediaType_Video);
                vOut.SetGUID(MF.MF_MT_SUBTYPE, MF.MFVideoFormat_H264);
                vOut.SetUINT32(MF.MF_MT_AVG_BITRATE, (uint)Math.Clamp(width * height * fps * 0.12, 800_000, 8_000_000));
                vOut.SetUINT32(MF.MF_MT_INTERLACE_MODE, 2);
                vOut.SetUINT64(MF.MF_MT_FRAME_SIZE, Pack(width, height));
                vOut.SetUINT64(MF.MF_MT_FRAME_RATE, Pack(fps, 1));
                vOut.SetUINT64(MF.MF_MT_PIXEL_ASPECT_RATIO, Pack(1, 1));
                _w.AddStream(vOut, out _video);

                MF.MFCreateMediaType(out IMFMediaType vIn);
                vIn.SetGUID(MF.MF_MT_MAJOR_TYPE, MF.MFMediaType_Video);
                vIn.SetGUID(MF.MF_MT_SUBTYPE, MF.MFVideoFormat_RGB32);
                vIn.SetUINT32(MF.MF_MT_INTERLACE_MODE, 2);
                vIn.SetUINT64(MF.MF_MT_FRAME_SIZE, Pack(width, height));
                vIn.SetUINT64(MF.MF_MT_FRAME_RATE, Pack(fps, 1));
                vIn.SetUINT64(MF.MF_MT_PIXEL_ASPECT_RATIO, Pack(1, 1));
                vIn.SetUINT32(MF.MF_MT_DEFAULT_STRIDE, (uint)(width * 4)); // yuxarıdan aşağı sətirlər
                _w.SetInputMediaType(_video, vIn, null);

                if (audio)
                {
                    try
                    {
                        MF.MFCreateMediaType(out IMFMediaType aOut);
                        aOut.SetGUID(MF.MF_MT_MAJOR_TYPE, MF.MFMediaType_Audio);
                        aOut.SetGUID(MF.MF_MT_SUBTYPE, MF.MFAudioFormat_AAC);
                        aOut.SetUINT32(MF.MF_MT_AUDIO_BITS_PER_SAMPLE, 16);
                        aOut.SetUINT32(MF.MF_MT_AUDIO_SAMPLES_PER_SECOND, MicCapture.Rate);
                        aOut.SetUINT32(MF.MF_MT_AUDIO_NUM_CHANNELS, 1);
                        aOut.SetUINT32(MF.MF_MT_AUDIO_AVG_BYTES_PER_SECOND, 16000);
                        _w.AddStream(aOut, out int ai);

                        MF.MFCreateMediaType(out IMFMediaType aIn);
                        aIn.SetGUID(MF.MF_MT_MAJOR_TYPE, MF.MFMediaType_Audio);
                        aIn.SetGUID(MF.MF_MT_SUBTYPE, MF.MFAudioFormat_PCM);
                        aIn.SetUINT32(MF.MF_MT_AUDIO_BITS_PER_SAMPLE, 16);
                        aIn.SetUINT32(MF.MF_MT_AUDIO_SAMPLES_PER_SECOND, MicCapture.Rate);
                        aIn.SetUINT32(MF.MF_MT_AUDIO_NUM_CHANNELS, 1);
                        aIn.SetUINT32(MF.MF_MT_AUDIO_BLOCK_ALIGNMENT, 2);
                        aIn.SetUINT32(MF.MF_MT_AUDIO_AVG_BYTES_PER_SECOND, MicCapture.Rate * 2);
                        _w.SetInputMediaType(ai, aIn, null);
                        _audio = ai;
                    }
                    catch (Exception ex) { Log.Error("AAC", ex); throw; }
                }
                _w.BeginWriting();
            }

            private static ulong Pack(int hi, int lo) => ((ulong)(uint)hi << 32) | (uint)lo;

            private void Write(int stream, byte[] data, long time, long dur)
            {
                MF.MFCreateMemoryBuffer(data.Length, out IMFMediaBuffer buf);
                buf.Lock(out IntPtr p, out _, out _);
                Marshal.Copy(data, 0, p, data.Length);
                buf.Unlock();
                buf.SetCurrentLength(data.Length);
                MF.MFCreateSample(out IMFSample s);
                s.AddBuffer(buf);
                s.SetSampleTime(time);
                s.SetSampleDuration(dur);
                _w.WriteSample(stream, s);
                Marshal.ReleaseComObject(s);
                Marshal.ReleaseComObject(buf);
            }

            public void WriteVideo(byte[] bgra, long t, long d) => Write(_video, bgra, t, d);

            public void WriteAudio(byte[] pcm, long t, long d)
            {
                if (_audio >= 0) Write(_audio, pcm, t, d);
            }

            public void Dispose()
            {
                if (_w != null)
                {
                    try { _w.Finalize_(); } finally { Marshal.ReleaseComObject(_w); _w = null; }
                }
                if (_started) { MF.MFShutdown(); _started = false; }
            }
        }

        // ==================================================================
        // Ehtiyat: AVI (MJPEG), səssiz
        // ==================================================================
        private sealed class AviSink : IFrameSink
        {
            private readonly FileStream _fs;
            private readonly BinaryWriter _bw;
            private readonly int _w, _h, _fps;
            private long _moviListPos, _moviStart;
            private readonly List<(uint off, uint size)> _index = new List<(uint, uint)>();
            private long _lastFrameTime = -1;

            public AviSink(string path, int w, int h, int fps)
            {
                _w = w; _h = h; _fps = fps;
                _fs = new FileStream(path, FileMode.Create, FileAccess.Write, FileShare.Read);
                _bw = new BinaryWriter(_fs);
                WriteHeaders();
            }

            private void FourCC(string s) => _bw.Write(System.Text.Encoding.ASCII.GetBytes(s));

            private void WriteHeaders()
            {
                FourCC("RIFF"); _bw.Write(0u); FourCC("AVI ");
                FourCC("LIST"); _bw.Write(192u); FourCC("hdrl");
                FourCC("avih"); _bw.Write(56u);
                _bw.Write((uint)(1000000 / _fps)); _bw.Write((uint)(_w * _h * 3 * _fps)); _bw.Write(0u); _bw.Write(0x10u);
                _bw.Write(0u); _bw.Write(0u); _bw.Write(1u); _bw.Write((uint)(_w * _h * 3)); _bw.Write((uint)_w); _bw.Write((uint)_h);
                _bw.Write(0u); _bw.Write(0u); _bw.Write(0u); _bw.Write(0u);
                FourCC("LIST"); _bw.Write(116u); FourCC("strl");
                FourCC("strh"); _bw.Write(56u); FourCC("vids"); FourCC("MJPG");
                _bw.Write(0u); _bw.Write((ushort)0); _bw.Write((ushort)0); _bw.Write(0u); _bw.Write(1u); _bw.Write((uint)_fps);
                _bw.Write(0u); _bw.Write(0u); _bw.Write((uint)(_w * _h * 3)); _bw.Write(10000u); _bw.Write(0u);
                _bw.Write((short)0); _bw.Write((short)0); _bw.Write((short)_w); _bw.Write((short)_h);
                FourCC("strf"); _bw.Write(40u);
                _bw.Write(40u); _bw.Write(_w); _bw.Write(_h); _bw.Write((ushort)1); _bw.Write((ushort)24); FourCC("MJPG");
                _bw.Write((uint)(_w * _h * 3)); _bw.Write(0); _bw.Write(0); _bw.Write(0u); _bw.Write(0u);
                FourCC("LIST"); _moviListPos = _fs.Position; _bw.Write(0u); _moviStart = _fs.Position; FourCC("movi");
            }

            public void WriteVideo(byte[] bgra, long t, long d)
            {
                // Sabit kadr sürəti: buraxılmış kadrları təkrarlayırıq ki, vaxt düzgün olsun
                long frameDur = 10_000_000L / _fps;
                int repeats = _lastFrameTime < 0 ? 1 : (int)Math.Max(1, Math.Min(_fps, (t - _lastFrameTime) / frameDur));
                _lastFrameTime = t;
                var bmp = BitmapSource.Create(_w, _h, 96, 96, PixelFormats.Bgr32, null, bgra, _w * 4);
                var enc = new JpegBitmapEncoder { QualityLevel = 78 };
                enc.Frames.Add(BitmapFrame.Create(bmp));
                byte[] data;
                using (var ms = new MemoryStream()) { enc.Save(ms); data = ms.ToArray(); }
                for (int i = 0; i < repeats; i++)
                {
                    _index.Add(((uint)(_fs.Position - _moviStart), (uint)data.Length));
                    FourCC("00dc"); _bw.Write((uint)data.Length); _bw.Write(data);
                    if ((data.Length & 1) == 1) _bw.Write((byte)0);
                }
            }

            public void WriteAudio(byte[] pcm, long t, long d) { }

            public void Dispose()
            {
                long moviEnd = _fs.Position;
                FourCC("idx1"); _bw.Write((uint)(_index.Count * 16));
                foreach (var (off, size) in _index) { FourCC("00dc"); _bw.Write(0x10u); _bw.Write(off); _bw.Write(size); }
                long end = _fs.Position;
                _fs.Seek(4, SeekOrigin.Begin); _bw.Write((uint)(end - 8));
                _fs.Seek(48, SeekOrigin.Begin); _bw.Write((uint)_index.Count);
                _fs.Seek(140, SeekOrigin.Begin); _bw.Write((uint)_index.Count);
                _fs.Seek(_moviListPos, SeekOrigin.Begin); _bw.Write((uint)(moviEnd - _moviStart));
                _bw.Flush(); _bw.Close();
            }
        }
    }

    // ======================================================================
    // Mikrofon (winmm waveIn, hadisə əsaslı — callback içində API çağırışı yoxdur)
    // ======================================================================
    internal sealed class MicCapture : IDisposable
    {
        public const int Rate = 44100;
        private const int BufCount = 8, BufBytes = 8820; // 100 ms
        private IntPtr _h;
        private readonly AutoResetEvent _evt = new AutoResetEvent(false);
        private readonly IntPtr[] _hdr = new IntPtr[BufCount];
        private readonly IntPtr[] _buf = new IntPtr[BufCount];
        private readonly Queue<byte[]> _q = new Queue<byte[]>();
        private Thread _thread;
        private volatile bool _run;
        private int _next;
        public volatile bool Paused;

        [StructLayout(LayoutKind.Sequential)]
        private struct WAVEFORMATEX { public ushort wFormatTag, nChannels; public uint nSamplesPerSec, nAvgBytesPerSec; public ushort nBlockAlign, wBitsPerSample, cbSize; }

        [StructLayout(LayoutKind.Sequential)]
        private struct WAVEHDR { public IntPtr lpData; public uint dwBufferLength, dwBytesRecorded; public IntPtr dwUser; public uint dwFlags, dwLoops; public IntPtr lpNext, reserved; }

        [DllImport("winmm.dll")] private static extern int waveInGetNumDevs();
        [DllImport("winmm.dll")] private static extern int waveInOpen(out IntPtr h, uint dev, ref WAVEFORMATEX fmt, IntPtr cb, IntPtr inst, uint flags);
        [DllImport("winmm.dll")] private static extern int waveInPrepareHeader(IntPtr h, IntPtr hdr, int size);
        [DllImport("winmm.dll")] private static extern int waveInUnprepareHeader(IntPtr h, IntPtr hdr, int size);
        [DllImport("winmm.dll")] private static extern int waveInAddBuffer(IntPtr h, IntPtr hdr, int size);
        [DllImport("winmm.dll")] private static extern int waveInStart(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveInStop(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveInReset(IntPtr h);
        [DllImport("winmm.dll")] private static extern int waveInClose(IntPtr h);

        private const uint WAVE_MAPPER = 0xFFFFFFFF, CALLBACK_EVENT = 0x00050000, WHDR_DONE = 1;
        private static readonly int HdrSize = Marshal.SizeOf<WAVEHDR>();

        public static MicCapture TryOpen()
        {
            try
            {
                if (waveInGetNumDevs() <= 0) return null;
                var m = new MicCapture();
                if (!m.Open()) { m.Dispose(); return null; }
                return m;
            }
            catch (Exception ex) { Log.Error("Mic", ex); return null; }
        }

        private bool Open()
        {
            var fmt = new WAVEFORMATEX { wFormatTag = 1, nChannels = 1, nSamplesPerSec = Rate, wBitsPerSample = 16, nBlockAlign = 2, nAvgBytesPerSec = Rate * 2 };
            if (waveInOpen(out _h, WAVE_MAPPER, ref fmt, _evt.SafeWaitHandle.DangerousGetHandle(), IntPtr.Zero, CALLBACK_EVENT) != 0) { _h = IntPtr.Zero; return false; }
            for (int i = 0; i < BufCount; i++)
            {
                _buf[i] = Marshal.AllocHGlobal(BufBytes);
                _hdr[i] = Marshal.AllocHGlobal(HdrSize);
                Marshal.StructureToPtr(new WAVEHDR { lpData = _buf[i], dwBufferLength = BufBytes }, _hdr[i], false);
                waveInPrepareHeader(_h, _hdr[i], HdrSize);
                waveInAddBuffer(_h, _hdr[i], HdrSize);
            }
            return true;
        }

        public void Start()
        {
            _run = true;
            _thread = new Thread(Loop) { IsBackground = true, Name = "PenSync mic" };
            _thread.Start();
            waveInStart(_h);
        }

        private void Loop()
        {
            while (_run)
            {
                _evt.WaitOne(200);
                Drain(true);
            }
        }

        private void Drain(bool requeue)
        {
            for (int n = 0; n < BufCount; n++)
            {
                var hdr = Marshal.PtrToStructure<WAVEHDR>(_hdr[_next]);
                if ((hdr.dwFlags & WHDR_DONE) == 0) break;
                if (hdr.dwBytesRecorded > 0 && !Paused)
                {
                    var data = new byte[hdr.dwBytesRecorded];
                    Marshal.Copy(hdr.lpData, data, 0, data.Length);
                    lock (_q) _q.Enqueue(data);
                }
                if (requeue && _run)
                {
                    waveInUnprepareHeader(_h, _hdr[_next], HdrSize);
                    Marshal.StructureToPtr(new WAVEHDR { lpData = _buf[_next], dwBufferLength = BufBytes }, _hdr[_next], false);
                    waveInPrepareHeader(_h, _hdr[_next], HdrSize);
                    waveInAddBuffer(_h, _hdr[_next], HdrSize);
                }
                _next = (_next + 1) % BufCount;
            }
        }

        public byte[] DequeueAll()
        {
            lock (_q)
            {
                if (_q.Count == 0) return null;
                int total = 0;
                foreach (var c in _q) total += c.Length;
                var all = new byte[total];
                int o = 0;
                while (_q.Count > 0) { var c = _q.Dequeue(); Buffer.BlockCopy(c, 0, all, o, c.Length); o += c.Length; }
                return all;
            }
        }

        public void Stop()
        {
            if (!_run) return;
            _run = false;
            _evt.Set();
            _thread?.Join(1000);
            if (_h != IntPtr.Zero)
            {
                waveInStop(_h);
                waveInReset(_h);
                Drain(false);
            }
        }

        public void Dispose()
        {
            Stop();
            if (_h != IntPtr.Zero)
            {
                for (int i = 0; i < BufCount; i++)
                {
                    if (_hdr[i] != IntPtr.Zero) { waveInUnprepareHeader(_h, _hdr[i], HdrSize); Marshal.FreeHGlobal(_hdr[i]); _hdr[i] = IntPtr.Zero; }
                    if (_buf[i] != IntPtr.Zero) { Marshal.FreeHGlobal(_buf[i]); _buf[i] = IntPtr.Zero; }
                }
                waveInClose(_h);
                _h = IntPtr.Zero;
            }
            _evt.Dispose();
        }
    }

    // ======================================================================
    // Media Foundation COM interfeysləri
    // ======================================================================
    internal static class MF
    {
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFStartup(int version, int flags);
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFShutdown();
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFCreateAttributes(out IMFAttributes attr, int size);
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFCreateMediaType(out IMFMediaType type);
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFCreateMemoryBuffer(int max, out IMFMediaBuffer buf);
        [DllImport("mfplat.dll", ExactSpelling = true, PreserveSig = false)] public static extern void MFCreateSample(out IMFSample s);
        [DllImport("mfreadwrite.dll", ExactSpelling = true, PreserveSig = false)]
        public static extern void MFCreateSinkWriterFromURL([MarshalAs(UnmanagedType.LPWStr)] string url, IntPtr byteStream, IMFAttributes attr, out IMFSinkWriter writer);

        public static readonly Guid MF_MT_MAJOR_TYPE = new Guid("48eba18e-f8c9-4687-bf11-0a74c9f96a8f");
        public static readonly Guid MF_MT_SUBTYPE = new Guid("f7e34c9a-42e8-4714-b74b-cb29d72c35e5");
        public static readonly Guid MF_MT_AVG_BITRATE = new Guid("20332624-fb0d-4d9e-bd0d-cbf6786c102e");
        public static readonly Guid MF_MT_INTERLACE_MODE = new Guid("e2724bb8-e676-4806-b4b2-a8d6efb44ccd");
        public static readonly Guid MF_MT_FRAME_SIZE = new Guid("1652c33d-d6b2-4012-b834-72030849a37d");
        public static readonly Guid MF_MT_FRAME_RATE = new Guid("c459a2e8-3d2c-4e44-b132-fee5156c7bb0");
        public static readonly Guid MF_MT_PIXEL_ASPECT_RATIO = new Guid("c6376a1e-8d0a-4027-be45-6d9a0ad39bb6");
        public static readonly Guid MF_MT_DEFAULT_STRIDE = new Guid("644b4e48-1e02-4516-b0eb-c01ca9d49ac6");
        public static readonly Guid MF_READWRITE_ENABLE_HARDWARE_TRANSFORMS = new Guid("a634a91c-822b-41b9-a494-4de4643612b0");
        public static readonly Guid MF_MT_AUDIO_NUM_CHANNELS = new Guid("37e48bf5-645e-4c5b-89de-ada9e29b696a");
        public static readonly Guid MF_MT_AUDIO_SAMPLES_PER_SECOND = new Guid("5faeeae7-0290-4c31-9e8a-c534f68d9dba");
        public static readonly Guid MF_MT_AUDIO_AVG_BYTES_PER_SECOND = new Guid("1aab75c8-cfef-451c-ab95-ac034b8e1731");
        public static readonly Guid MF_MT_AUDIO_BLOCK_ALIGNMENT = new Guid("322de230-9eeb-43bd-ab7a-ff412251541d");
        public static readonly Guid MF_MT_AUDIO_BITS_PER_SAMPLE = new Guid("f2deb57f-40fa-4764-aa33-ed4f2d1ff669");
        public static readonly Guid MFMediaType_Video = new Guid("73646976-0000-0010-8000-00AA00389B71");
        public static readonly Guid MFMediaType_Audio = new Guid("73647561-0000-0010-8000-00AA00389B71");
        public static readonly Guid MFVideoFormat_H264 = new Guid("34363248-0000-0010-8000-00AA00389B71");
        public static readonly Guid MFVideoFormat_RGB32 = new Guid("00000016-0000-0010-8000-00AA00389B71");
        public static readonly Guid MFAudioFormat_AAC = new Guid("00001610-0000-0010-8000-00AA00389B71");
        public static readonly Guid MFAudioFormat_PCM = new Guid("00000001-0000-0010-8000-00AA00389B71");
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("2cd2d921-c447-44a7-a13c-4adabfc247e3")]
    internal interface IMFAttributes
    {
        void GetItem([In] in Guid key, IntPtr value);
        void GetItemType([In] in Guid key, out int type);
        void CompareItem([In] in Guid key, IntPtr value, out bool result);
        void Compare(IMFAttributes theirs, int type, out bool result);
        void GetUINT32([In] in Guid key, out uint value);
        void GetUINT64([In] in Guid key, out ulong value);
        void GetDouble([In] in Guid key, out double value);
        void GetGUID([In] in Guid key, out Guid value);
        void GetStringLength([In] in Guid key, out uint len);
        void GetString([In] in Guid key, IntPtr buf, uint size, out uint len);
        void GetAllocatedString([In] in Guid key, out IntPtr buf, out uint len);
        void GetBlobSize([In] in Guid key, out uint size);
        void GetBlob([In] in Guid key, IntPtr buf, uint size, out uint written);
        void GetAllocatedBlob([In] in Guid key, out IntPtr buf, out uint size);
        void GetUnknown([In] in Guid key, [In] in Guid riid, out IntPtr ppv);
        void SetItem([In] in Guid key, IntPtr value);
        void DeleteItem([In] in Guid key);
        void DeleteAllItems();
        void SetUINT32([In] in Guid key, uint value);
        void SetUINT64([In] in Guid key, ulong value);
        void SetDouble([In] in Guid key, double value);
        void SetGUID([In] in Guid key, [In] in Guid value);
        void SetString([In] in Guid key, [MarshalAs(UnmanagedType.LPWStr)] string value);
        void SetBlob([In] in Guid key, IntPtr buf, uint size);
        void SetUnknown([In] in Guid key, [MarshalAs(UnmanagedType.IUnknown)] object unk);
        void LockStore();
        void UnlockStore();
        void GetCount(out uint count);
        void GetItemByIndex(uint index, out Guid key, IntPtr value);
        void CopyAllItems(IMFAttributes dest);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("44ae0fa8-ea31-4109-8d2e-4cae4997c555")]
    internal interface IMFMediaType
    {
        void GetItem([In] in Guid key, IntPtr value);
        void GetItemType([In] in Guid key, out int type);
        void CompareItem([In] in Guid key, IntPtr value, out bool result);
        void Compare(IMFAttributes theirs, int type, out bool result);
        void GetUINT32([In] in Guid key, out uint value);
        void GetUINT64([In] in Guid key, out ulong value);
        void GetDouble([In] in Guid key, out double value);
        void GetGUID([In] in Guid key, out Guid value);
        void GetStringLength([In] in Guid key, out uint len);
        void GetString([In] in Guid key, IntPtr buf, uint size, out uint len);
        void GetAllocatedString([In] in Guid key, out IntPtr buf, out uint len);
        void GetBlobSize([In] in Guid key, out uint size);
        void GetBlob([In] in Guid key, IntPtr buf, uint size, out uint written);
        void GetAllocatedBlob([In] in Guid key, out IntPtr buf, out uint size);
        void GetUnknown([In] in Guid key, [In] in Guid riid, out IntPtr ppv);
        void SetItem([In] in Guid key, IntPtr value);
        void DeleteItem([In] in Guid key);
        void DeleteAllItems();
        void SetUINT32([In] in Guid key, uint value);
        void SetUINT64([In] in Guid key, ulong value);
        void SetDouble([In] in Guid key, double value);
        void SetGUID([In] in Guid key, [In] in Guid value);
        void SetString([In] in Guid key, [MarshalAs(UnmanagedType.LPWStr)] string value);
        void SetBlob([In] in Guid key, IntPtr buf, uint size);
        void SetUnknown([In] in Guid key, [MarshalAs(UnmanagedType.IUnknown)] object unk);
        void LockStore();
        void UnlockStore();
        void GetCount(out uint count);
        void GetItemByIndex(uint index, out Guid key, IntPtr value);
        void CopyAllItems(IMFAttributes dest);
        // IMFMediaType
        void GetMajorType(out Guid major);
        void IsCompressedFormat(out bool compressed);
        void IsEqual(IMFMediaType other, out uint flags);
        void GetRepresentation(Guid rep, out IntPtr repr);
        void FreeRepresentation(Guid rep, IntPtr repr);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("045FA593-8799-42b8-BC8D-8968C6453507")]
    internal interface IMFMediaBuffer
    {
        void Lock(out IntPtr buf, out int max, out int cur);
        void Unlock();
        void GetCurrentLength(out int len);
        void SetCurrentLength(int len);
        void GetMaxLength(out int max);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("c40a00f2-b93a-4d80-ae8c-5a1c634f58e4")]
    internal interface IMFSample
    {
        void GetItem([In] in Guid key, IntPtr value);
        void GetItemType([In] in Guid key, out int type);
        void CompareItem([In] in Guid key, IntPtr value, out bool result);
        void Compare(IMFAttributes theirs, int type, out bool result);
        void GetUINT32([In] in Guid key, out uint value);
        void GetUINT64([In] in Guid key, out ulong value);
        void GetDouble([In] in Guid key, out double value);
        void GetGUID([In] in Guid key, out Guid value);
        void GetStringLength([In] in Guid key, out uint len);
        void GetString([In] in Guid key, IntPtr buf, uint size, out uint len);
        void GetAllocatedString([In] in Guid key, out IntPtr buf, out uint len);
        void GetBlobSize([In] in Guid key, out uint size);
        void GetBlob([In] in Guid key, IntPtr buf, uint size, out uint written);
        void GetAllocatedBlob([In] in Guid key, out IntPtr buf, out uint size);
        void GetUnknown([In] in Guid key, [In] in Guid riid, out IntPtr ppv);
        void SetItem([In] in Guid key, IntPtr value);
        void DeleteItem([In] in Guid key);
        void DeleteAllItems();
        void SetUINT32([In] in Guid key, uint value);
        void SetUINT64([In] in Guid key, ulong value);
        void SetDouble([In] in Guid key, double value);
        void SetGUID([In] in Guid key, [In] in Guid value);
        void SetString([In] in Guid key, [MarshalAs(UnmanagedType.LPWStr)] string value);
        void SetBlob([In] in Guid key, IntPtr buf, uint size);
        void SetUnknown([In] in Guid key, [MarshalAs(UnmanagedType.IUnknown)] object unk);
        void LockStore();
        void UnlockStore();
        void GetCount(out uint count);
        void GetItemByIndex(uint index, out Guid key, IntPtr value);
        void CopyAllItems(IMFAttributes dest);
        // IMFSample
        void GetSampleFlags(out uint flags);
        void SetSampleFlags(uint flags);
        void GetSampleTime(out long time);
        void SetSampleTime(long time);
        void GetSampleDuration(out long dur);
        void SetSampleDuration(long dur);
        void GetBufferCount(out uint count);
        void GetBufferByIndex(uint index, out IMFMediaBuffer buf);
        void ConvertToContiguousBuffer(out IMFMediaBuffer buf);
        void AddBuffer(IMFMediaBuffer buf);
        void RemoveBufferByIndex(uint index);
        void RemoveAllBuffers();
        void GetTotalLength(out uint len);
        void CopyToBuffer(IMFMediaBuffer buf);
    }

    [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("3137f1cd-fe5e-4805-a5d8-fb477448cb3d")]
    internal interface IMFSinkWriter
    {
        void AddStream(IMFMediaType target, out int index);
        void SetInputMediaType(int index, IMFMediaType input, IMFAttributes encodingParams);
        void BeginWriting();
        void WriteSample(int index, IMFSample sample);
        void SendStreamTick(int index, long time);
        void PlaceMarker(int index, IntPtr ctx);
        void NotifyEndOfSegment(int index);
        void Flush(int index);
        [PreserveSig] int Finalize_();
        void GetServiceForStream(int index, [In] in Guid service, [In] in Guid riid, out IntPtr ppv);
        void GetStatistics(int index, IntPtr stats);
    }
}
