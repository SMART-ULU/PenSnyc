// AUTOMATIK YARADILIB — android/www/js/icons.js faylından (gen-icons-cs.js).
// Fənlərə görə ikon kitabxanası — Web versiyası ilə EYNİ məlumat. Əllə redaktə etmə.
namespace PenSync
{
    public struct IconPath { public string D; public string Fill; public string Stroke; public double W; public bool C; }
    public struct IconLiquid { public bool Has; public string D; public double Top; public double Bottom; public double Level; public string Color; }
    public sealed class IconDef { public string Id; public string Name; public double VbW; public double VbH; public IconLiquid Liquid; public IconPath[] Paths; }

    public static class Icons
    {
        public static readonly (string Key, string Label)[] Subjects =
        {
            ("kimya", "Kimya"),
            ("fizika", "Fizika"),
            ("biologiya", "Biologiya"),
            ("riyaziyyat", "Riyaziyyat"),
            ("cografiya", "Coğrafiya"),
            ("tarix", "Tarix"),
        };

        public static readonly System.Collections.Generic.Dictionary<string, IconDef[]> Lib = new System.Collections.Generic.Dictionary<string, IconDef[]>
        {
            ["kimya"] = new IconDef[]
            {
                new IconDef { Id = "menzurka", Name = "Menzurka", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = true, D = "M30 24 L30 78 Q30 86 40 86 L60 86 Q70 86 70 78 L70 24 Z", Top = 24, Bottom = 86, Level = 0.55, Color = "#4FC3F7" }, Paths = new IconPath[]
                {
                    new IconPath { D = "M28 20 L28 78 Q28 88 40 88 L60 88 Q72 88 72 78 L72 20", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M24 20 L76 20", Fill = null, Stroke = "#37474F", W = 5, C = false },
                    new IconPath { D = "M62 30 L70 30 M62 42 L70 42 M62 55 L70 55", Fill = null, Stroke = "#90A4AE", W = 2, C = false },
                } },
                new IconDef { Id = "kolba", Name = "Konus kolba", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = true, D = "M43 40 L24 82 Q22 88 30 88 L70 88 Q78 88 76 82 L57 40 Z", Top = 42, Bottom = 88, Level = 0.5, Color = "#CE93D8" }, Paths = new IconPath[]
                {
                    new IconPath { D = "M42 16 L42 40 L22 82 Q20 90 30 90 L70 90 Q80 90 78 82 L58 40 L58 16", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M38 16 L62 16", Fill = null, Stroke = "#37474F", W = 5, C = false },
                } },
                new IconDef { Id = "sinaq", Name = "Sınaq şüşəsi", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = true, D = "M42 16 L42 76 Q42 86 50 86 Q58 86 58 76 L58 16 Z", Top = 16, Bottom = 86, Level = 0.55, Color = "#81C784" }, Paths = new IconPath[]
                {
                    new IconPath { D = "M40 12 L40 76 Q40 90 50 90 Q60 90 60 76 L60 12", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M36 12 L64 12", Fill = null, Stroke = "#37474F", W = 5, C = false },
                } },
                new IconDef { Id = "yumru-kolba", Name = "Yumru kolba", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = true, D = "M50 68 m-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0 Z", Top = 44, Bottom = 92, Level = 0.5, Color = "#FFB74D" }, Paths = new IconPath[]
                {
                    new IconPath { D = "M44 14 L44 44 M56 14 L56 44", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M50 44 m-28 24 a28 28 0 1 0 56 0 a28 28 0 1 0 -56 0", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M40 14 L60 14", Fill = null, Stroke = "#37474F", W = 5, C = false },
                } },
                new IconDef { Id = "qif", Name = "Qıf", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M18 20 L82 20 L56 56 L56 86 L44 86 L44 56 Z", Fill = "#B3E5FC", Stroke = "#37474F", W = 4, C = false },
                } },
                new IconDef { Id = "bunsen", Name = "Bunsen qızdırıcısı", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M38 90 L62 90 L58 50 L42 50 Z", Fill = "#90A4AE", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M46 50 L54 50 L54 30 L46 30 Z", Fill = null, Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M50 8 Q40 24 50 32 Q60 24 50 8 Z", Fill = "#FF7043", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M50 16 Q44 26 50 30 Q56 26 50 16 Z", Fill = "#FFEE58", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "silindr", Name = "Ölçü silindri", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = true, D = "M42 14 L42 84 Q42 87 50 87 Q58 87 58 84 L58 14 Z", Top = 14, Bottom = 87, Level = 0.6, Color = "#4DD0E1" }, Paths = new IconPath[]
                {
                    new IconPath { D = "M40 10 L40 84 Q40 90 50 90 Q60 90 60 84 L60 10", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M34 90 L66 90", Fill = null, Stroke = "#37474F", W = 5, C = false },
                    new IconPath { D = "M52 24 L60 24 M52 36 L60 36 M52 50 L60 50 M52 64 L60 64", Fill = null, Stroke = "#90A4AE", W = 2, C = false },
                } },
                new IconDef { Id = "mol-h2o", Name = "Su molekulu H₂O", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 58 L26 40 M50 58 L74 40", Fill = null, Stroke = "#B0BEC5", W = 7, C = false },
                    new IconPath { D = "M50 58 m-16 0 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M26 40 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", Fill = "#ECEFF1", Stroke = "#90A4AE", W = 2, C = false },
                    new IconPath { D = "M74 40 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", Fill = "#ECEFF1", Stroke = "#90A4AE", W = 2, C = false },
                } },
                new IconDef { Id = "mol-co2", Name = "CO₂ molekulu", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M22 50 L50 50 L78 50", Fill = null, Stroke = "#B0BEC5", W = 7, C = false },
                    new IconPath { D = "M50 50 m-15 0 a15 15 0 1 0 30 0 a15 15 0 1 0 -30 0", Fill = "#455A64", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M22 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M78 50 m-11 0 a11 11 0 1 0 22 0 a11 11 0 1 0 -22 0", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "probirka-dayaq", Name = "Sınaq şüşələri dayağı", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M20 40 L36 40 L36 78 Q36 86 28 86 Q20 86 20 78 Z", Fill = "#4FC3F7", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M64 40 L80 40 L80 78 Q80 86 72 86 Q64 86 64 78 Z", Fill = "#CE93D8", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M42 40 L58 40 L58 78 Q58 86 50 86 Q42 86 42 78 Z", Fill = "#81C784", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M14 40 L86 40", Fill = null, Stroke = "#8D6E63", W = 6, C = false },
                } },
            },
            ["fizika"] = new IconDef[]
            {
                new IconDef { Id = "maqnit", Name = "Maqnit", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M26 18 L44 18 L44 60 Q44 68 50 68 Q56 68 56 60 L56 18 L74 18 L74 60 Q74 86 50 86 Q26 86 26 60 Z", Fill = "#90A4AE", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M26 18 L44 18 L44 34 L26 34 Z", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M56 18 L74 18 L74 34 L56 34 Z", Fill = "#42A5F5", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "yay", Name = "Yay (spring)", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M12 50 L22 50 M22 34 L34 66 L46 34 L58 66 L70 34 L78 50 M78 50 L88 50", Fill = null, Stroke = "#546E7A", W = 5, C = false },
                } },
                new IconDef { Id = "blok", Name = "Pulley (blok)", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 34 m-18 0 a18 18 0 1 0 36 0 a18 18 0 1 0 -36 0", Fill = "#CFD8DC", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M50 34 m-5 0 a5 5 0 1 0 10 0 a5 5 0 1 0 -10 0", Fill = "#37474F", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M36 44 L36 78 M64 44 L64 78", Fill = null, Stroke = "#8D6E63", W = 3, C = false },
                    new IconPath { D = "M32 78 L68 78 L63 92 L37 92 Z", Fill = "#FF8A65", Stroke = "#37474F", W = 2, C = false },
                } },
                new IconDef { Id = "mayatnik", Name = "Mayatник", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M26 16 L74 16", Fill = null, Stroke = "#37474F", W = 5, C = false },
                    new IconPath { D = "M50 16 L68 72", Fill = null, Stroke = "#546E7A", W = 2, C = false },
                    new IconPath { D = "M68 78 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0", Fill = "#42A5F5", Stroke = "#37474F", W = 2, C = false },
                } },
                new IconDef { Id = "termometr", Name = "Termometr", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M44 16 Q44 10 50 10 Q56 10 56 16 L56 68 Q62 72 62 80 Q62 92 50 92 Q38 92 38 80 Q38 72 44 68 Z", Fill = "#FFFFFF", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M50 80 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M47 44 L53 44 L53 78 L47 78 Z", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "lampa", Name = "Lampa", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 12 m-24 0 a24 24 0 1 0 48 0 a24 24 0 1 0 -48 0", Fill = "#FFF59D", Stroke = "#FBC02D", W = 3, C = false },
                    new IconPath { D = "M42 34 L50 46 L58 34", Fill = null, Stroke = "#FB8C00", W = 3, C = false },
                    new IconPath { D = "M40 62 L60 62 L58 74 L42 74 Z", Fill = "#B0BEC5", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M42 80 L58 80 M44 86 L56 86", Fill = null, Stroke = "#78909C", W = 3, C = false },
                } },
                new IconDef { Id = "batareya", Name = "Batareya", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M20 34 L72 34 L72 66 L20 66 Z", Fill = "#66BB6A", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M72 42 L80 42 L80 58 L72 58 Z", Fill = "#37474F", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M34 44 L34 56 M28 50 L40 50 M58 50 L68 50", Fill = null, Stroke = "#FFFFFF", W = 4, C = false },
                } },
                new IconDef { Id = "vektor", Name = "Qüvvə vektoru", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M16 68 L78 40", Fill = null, Stroke = "#1E88E5", W = 5, C = false },
                    new IconPath { D = "M78 40 L64 40 M78 40 L70 52", Fill = null, Stroke = "#1E88E5", W = 5, C = false },
                    new IconPath { D = "M14 68 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0", Fill = "#1E88E5", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "terezi", Name = "Tərəzi", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 14 L50 30 M16 30 L84 30", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M16 30 L8 48 L24 48 Z", Fill = "#B0BEC5", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M84 30 L76 48 L92 48 Z", Fill = "#B0BEC5", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M44 78 L56 78 L56 86 L44 86 Z M38 86 L62 86", Fill = "#8D6E63", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M50 30 L50 78", Fill = null, Stroke = "#8D6E63", W = 3, C = false },
                } },
            },
            ["biologiya"] = new IconDef[]
            {
                new IconDef { Id = "urek", Name = "Ürək", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 84 C18 60 18 30 38 28 C47 27 50 37 50 42 C50 37 53 27 62 28 C82 30 82 60 50 84 Z", Fill = "#EF5350", Stroke = "#C62828", W = 3, C = false },
                } },
                new IconDef { Id = "yarpaq", Name = "Yarpaq", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 10 Q84 34 50 90 Q16 34 50 10 Z", Fill = "#66BB6A", Stroke = "#2E7D32", W = 3, C = false },
                    new IconPath { D = "M50 20 L50 84 M50 40 L34 32 M50 40 L66 32 M50 58 L32 50 M50 58 L68 50", Fill = null, Stroke = "#2E7D32", W = 2, C = false },
                } },
                new IconDef { Id = "huceyre", Name = "Hüceyrə", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 50 m-40 0 a40 30 0 1 0 80 0 a40 30 0 1 0 -80 0", Fill = "#C8E6C9", Stroke = "#388E3C", W = 3, C = false },
                    new IconPath { D = "M50 50 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0", Fill = "#AB47BC", Stroke = "#6A1B9A", W = 2, C = false },
                    new IconPath { D = "M28 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M72 56 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0", Fill = "#81C784", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "dnt", Name = "DNT", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M38 12 C58 26 58 38 38 50 C18 62 18 74 38 88", Fill = null, Stroke = "#1E88E5", W = 4, C = false },
                    new IconPath { D = "M62 12 C42 26 42 38 62 50 C82 62 82 74 62 88", Fill = null, Stroke = "#EF5350", W = 4, C = false },
                    new IconPath { D = "M42 22 L58 22 M48 34 L52 34 M42 50 L58 50 M48 66 L52 66 M42 78 L58 78", Fill = null, Stroke = "#90A4AE", W = 3, C = false },
                } },
                new IconDef { Id = "mikroskop", Name = "Mikroskop", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M30 90 L74 90 L70 82 L34 82 Z", Fill = "#546E7A", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M50 82 L50 54 Q50 40 64 36", Fill = null, Stroke = "#37474F", W = 5, C = false },
                    new IconPath { D = "M60 20 L74 24 L68 46 L54 42 Z", Fill = "#90A4AE", Stroke = "#37474F", W = 2, C = false },
                    new IconPath { D = "M36 66 L64 66", Fill = null, Stroke = "#37474F", W = 4, C = false },
                    new IconPath { D = "M46 70 L54 70 L54 78 L46 78 Z", Fill = "#4FC3F7", Stroke = "#37474F", W = 2, C = false },
                } },
                new IconDef { Id = "agac", Name = "Ağac", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M44 58 L44 88 L56 88 L56 58 Z", Fill = "#8D6E63", Stroke = "#5D4037", W = 2, C = false },
                    new IconPath { D = "M50 44 m-26 0 a26 26 0 1 0 52 0 a26 26 0 1 0 -52 0", Fill = "#66BB6A", Stroke = "#2E7D32", W = 3, C = false },
                } },
            },
            ["riyaziyyat"] = new IconDef[]
            {
                new IconDef { Id = "xetkes", Name = "Xətkeş", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M12 40 L88 40 L88 60 L12 60 Z", Fill = "#FFD54F", Stroke = "#F9A825", W = 3, C = false },
                    new IconPath { D = "M22 40 L22 50 M32 40 L32 48 M42 40 L42 50 M52 40 L52 48 M62 40 L62 50 M72 40 L72 48 M82 40 L82 50", Fill = null, Stroke = "#6D4C41", W = 2, C = false },
                } },
                new IconDef { Id = "pergar", Name = "Pərgar", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 16 L30 86 M50 16 L70 86", Fill = null, Stroke = "#455A64", W = 6, C = false },
                    new IconPath { D = "M50 16 m-6 0 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0", Fill = "#FFC107", Stroke = "#455A64", W = 2, C = false },
                    new IconPath { D = "M30 86 L26 92 M70 86 L62 86", Fill = null, Stroke = "#455A64", W = 4, C = false },
                    new IconPath { D = "M34 72 Q50 82 66 72", Fill = null, Stroke = "#90A4AE", W = 2, C = false },
                } },
                new IconDef { Id = "qoniya", Name = "Qoniya (xətkeş)", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M18 82 L82 82 L18 26 Z", Fill = "#B3E5FC", Stroke = "#0277BD", W = 3, C = false },
                    new IconPath { D = "M26 74 L34 74 L34 66", Fill = null, Stroke = "#0277BD", W = 2, C = false },
                } },
                new IconDef { Id = "kalkulyator", Name = "Kalkulyator", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M28 12 L72 12 L72 88 L28 88 Z", Fill = "#455A64", Stroke = "#263238", W = 3, C = false },
                    new IconPath { D = "M34 18 L66 18 L66 32 L34 32 Z", Fill = "#AED581", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M38 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 44 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M38 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 58 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M38 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M50 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M62 72 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0", Fill = "#CFD8DC", Stroke = null, W = 3, C = false },
                } },
            },
            ["cografiya"] = new IconDef[]
            {
                new IconDef { Id = "qlobus", Name = "Qlobus", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 42 m-30 0 a30 30 0 1 0 60 0 a30 30 0 1 0 -60 0", Fill = "#4FC3F7", Stroke = "#0277BD", W = 3, C = false },
                    new IconPath { D = "M20 42 L80 42 M50 12 L50 72 M28 24 Q50 34 72 24 M28 60 Q50 50 72 60", Fill = null, Stroke = "#0277BD", W = 2, C = false },
                    new IconPath { D = "M50 72 L50 86 M36 90 L64 90", Fill = null, Stroke = "#5D4037", W = 4, C = false },
                } },
                new IconDef { Id = "kompas", Name = "Kompas", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 50 m-34 0 a34 34 0 1 0 68 0 a34 34 0 1 0 -68 0", Fill = "#ECEFF1", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M50 24 L58 50 L50 44 Z", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M50 76 L42 50 L50 56 Z", Fill = "#90A4AE", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M50 50 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0", Fill = "#37474F", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "dag", Name = "Dağ", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M8 84 L36 32 L52 60 L66 34 L92 84 Z", Fill = "#78909C", Stroke = "#455A64", W = 3, C = false },
                    new IconPath { D = "M28 46 L36 32 L44 46 L38 42 L34 46 Z M60 46 L66 34 L72 46 L67 42 L63 46 Z", Fill = "#FFFFFF", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "vulkan", Name = "Vulkan", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M22 84 L40 44 L60 44 L78 84 Z", Fill = "#6D4C41", Stroke = "#4E342E", W = 3, C = false },
                    new IconPath { D = "M40 44 L60 44 L56 54 L44 54 Z", Fill = "#FF7043", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M48 44 L44 24 M56 44 L60 26 M50 42 L50 18", Fill = null, Stroke = "#FF5722", W = 4, C = false },
                } },
                new IconDef { Id = "xerite-pin", Name = "Xəritə nişanı", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M50 12 Q72 12 72 36 Q72 56 50 88 Q28 56 28 36 Q28 12 50 12 Z", Fill = "#EF5350", Stroke = "#C62828", W = 3, C = false },
                    new IconPath { D = "M50 36 m-10 0 a10 10 0 1 0 20 0 a10 10 0 1 0 -20 0", Fill = "#FFFFFF", Stroke = null, W = 3, C = false },
                } },
            },
            ["tarix"] = new IconDef[]
            {
                new IconDef { Id = "sutun", Name = "Sütun", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M28 16 L72 16 L72 26 L28 26 Z", Fill = "#ECEFF1", Stroke = "#90A4AE", W = 3, C = false },
                    new IconPath { D = "M34 26 L66 26 L64 80 L36 80 Z", Fill = "#F5F5F5", Stroke = "#90A4AE", W = 3, C = false },
                    new IconPath { D = "M44 28 L44 78 M50 28 L50 78 M56 28 L56 78", Fill = null, Stroke = "#CFD8DC", W = 2, C = false },
                    new IconPath { D = "M26 80 L74 80 L74 90 L26 90 Z", Fill = "#ECEFF1", Stroke = "#90A4AE", W = 3, C = false },
                } },
                new IconDef { Id = "amfora", Name = "Amfora", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M42 20 L58 20 L56 34 Q74 46 68 66 Q62 86 50 88 Q38 86 32 66 Q26 46 44 34 Z", Fill = "#D7935B", Stroke = "#8D5524", W = 3, C = false },
                    new IconPath { D = "M44 28 Q30 30 34 46 M56 28 Q70 30 66 46", Fill = null, Stroke = "#8D5524", W = 3, C = false },
                    new IconPath { D = "M40 20 L60 20", Fill = null, Stroke = "#8D5524", W = 5, C = false },
                } },
                new IconDef { Id = "tac", Name = "Tac", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M22 76 L28 36 L40 56 L50 28 L60 56 L72 36 L78 76 Z", Fill = "#FFD54F", Stroke = "#F9A825", W = 3, C = false },
                    new IconPath { D = "M20 76 L80 76 L80 86 L20 86 Z", Fill = "#FFC107", Stroke = "#F9A825", W = 3, C = false },
                    new IconPath { D = "M50 44 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0", Fill = "#EF5350", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M30 52 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0 M70 52 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0", Fill = "#42A5F5", Stroke = null, W = 3, C = false },
                } },
                new IconDef { Id = "qala", Name = "Qala", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M22 42 L22 34 L32 34 L32 42 L42 42 L42 34 L58 34 L58 42 L68 42 L68 34 L78 34 L78 42 L78 86 L22 86 Z", Fill = "#BCAAA4", Stroke = "#6D4C41", W = 3, C = false },
                    new IconPath { D = "M44 60 L56 60 L56 86 L44 86 Z", Fill = "#5D4037", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M32 52 L38 52 M62 52 L68 52", Fill = null, Stroke = "#6D4C41", W = 4, C = false },
                } },
                new IconDef { Id = "tumar", Name = "Tumar (scroll)", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M30 28 L70 28 L70 72 L30 72 Z", Fill = "#FFF3E0", Stroke = "#C9A66B", W = 3, C = false },
                    new IconPath { D = "M24 28 m0 0 a6 10 0 1 0 0.1 0 Z M76 72 m0 0 a6 10 0 1 0 0.1 0 Z", Fill = "#E0C085", Stroke = "#C9A66B", W = 2, C = false },
                    new IconPath { D = "M38 42 L62 42 M38 50 L62 50 M38 58 L54 58", Fill = null, Stroke = "#A1887F", W = 2, C = false },
                } },
                new IconDef { Id = "qum-saati", Name = "Qum saatı", VbW = 100, VbH = 100, Liquid = new IconLiquid { Has = false }, Paths = new IconPath[]
                {
                    new IconPath { D = "M26 16 L74 16 L74 20 L26 20 Z M26 84 L74 84 L74 88 L26 88 Z", Fill = "#8D6E63", Stroke = "#5D4037", W = 2, C = false },
                    new IconPath { D = "M32 20 L68 20 L52 50 L68 80 L32 80 L48 50 Z", Fill = "#B3E5FC", Stroke = "#37474F", W = 3, C = false },
                    new IconPath { D = "M40 26 L60 26 L52 44 L48 44 Z", Fill = "#FFCA28", Stroke = null, W = 3, C = false },
                    new IconPath { D = "M46 62 L54 62 L62 76 L38 76 Z", Fill = "#FFCA28", Stroke = null, W = 3, C = false },
                } },
            },
        };

        public static readonly System.Collections.Generic.Dictionary<string, IconDef> ById = BuildIndex();
        private static System.Collections.Generic.Dictionary<string, IconDef> BuildIndex()
        {
            var d = new System.Collections.Generic.Dictionary<string, IconDef>();
            foreach (var kv in Lib) foreach (var ic in kv.Value) d[ic.Id] = ic;
            return d;
        }
    }
}
