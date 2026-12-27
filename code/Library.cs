using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;

namespace TravelYolo
{
    public class City
    {
        public string id, name, region;
        public double lat, lon;
        public void Validate()
        {
            if (id == null || !Regex.IsMatch(id, @"^[a-zA-Z0-9_-]{1,50}$") ||
                String.IsNullOrWhiteSpace(name) || name.Length > 100 ||
                (region != null && region.Length > 100) ||
                !(Math.Abs(lat) <= 90 && Math.Abs(lon) <= 180))
                throw new InvalidDataException("城市信息不完整，请重新选择城市。");
        }
    }

    public class Photo
    {
        public string id, name, file, thumb, hash, added;
        public City city;
        public bool favorite, removed;
    }

    public class ImportReport
    {
        public int added, skipped, failed;
        public string firstError;
    }

    public sealed partial class Library
    {
        public readonly string Root;
        readonly string index;
        public List<Photo> Photos { get; private set; }
        public static JavaScriptSerializer Serializer()
        {
            return new JavaScriptSerializer { MaxJsonLength = 128 * 1024 * 1024 };
        }
        public Library(string path)
        {
            Root = path;
            Directory.CreateDirectory(Path.Combine(Root, "photos"));
            Directory.CreateDirectory(Path.Combine(Root, "thumbs"));
            index = Path.Combine(Root, "library.json");
            if (!File.Exists(index) && !File.Exists(index + ".bak"))
            {
                Photos = new List<Photo>();
                Save();
            }
            else
            {
                try
                {
                    Photos = Serializer().Deserialize<List<Photo>>(File.ReadAllText(index, Encoding.UTF8));
                    if (Photos == null) throw new InvalidDataException();
                    foreach (Photo p in Photos)
                    {
                        p.city.Validate();
                        SafePath(p.file);
                        SafePath(p.thumb);
                    }
                }
                catch (Exception e)
                {
                    throw new InvalidDataException("无法读取 data\\library.json，已停止写入以保护照片。请检查索引或使用 library.json.bak 备份。", e);
                }
            }
            PruneCityFolders();
        }

        public string SafePath(string relative)
        {
            if (String.IsNullOrEmpty(relative) || Path.IsPathRooted(relative) || relative.Contains(":"))
                throw new InvalidDataException("无效的照片路径。");
            string path = Path.GetFullPath(Path.Combine(Root, relative));
            if (!path.StartsWith(Root + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new InvalidDataException("照片路径不在数据目录中。");
            return path;
        }

        // Keep the previous complete catalogue until the new one is written in full.
        void Save()
        {
            string temp = index + ".tmp";
            File.WriteAllText(temp, Serializer().Serialize(Photos), new UTF8Encoding(false));
            if (File.Exists(index)) File.Replace(temp, index, index + ".bak", true);
            else File.Move(temp, index);
        }

        public Photo Find(string id)
        {
            return Photos.First(p => p.id == id);
        }

        public void Change(string id, string operation)
        {
            Photo p = Find(id);
            bool wasFavorite = p.favorite, wasRemoved = p.removed;
            if (operation == "favorite") p.favorite = !p.favorite;
            else p.removed = operation == "remove";
            try { Save(); }
            catch { p.favorite = wasFavorite; p.removed = wasRemoved; throw; }
        }

        static void WriteThumbnail(string source, string dest)
        {
            using (Image img = Image.FromFile(source, true))
            {
                if ((long)img.Width * img.Height > 150000000)
                    throw new InvalidDataException("照片像素过大");
                if (img.PropertyIdList.Contains(0x112))
                {
                    int orientation = img.GetPropertyItem(0x112).Value[0];
                    RotateFlipType[] rotations = { RotateFlipType.RotateNoneFlipNone,
                        RotateFlipType.RotateNoneFlipNone, RotateFlipType.RotateNoneFlipX,
                        RotateFlipType.Rotate180FlipNone, RotateFlipType.RotateNoneFlipY,
                        RotateFlipType.Rotate90FlipX, RotateFlipType.Rotate90FlipNone,
                        RotateFlipType.Rotate270FlipX, RotateFlipType.Rotate270FlipNone };
                    if (orientation < rotations.Length) img.RotateFlip(rotations[orientation]);
                }
                double scale = Math.Min(1, 540.0 / Math.Max(img.Width, img.Height));
                using (Bitmap b = new Bitmap(Math.Max(1, (int)(img.Width * scale)), Math.Max(1, (int)(img.Height * scale))))
                {
                    using (Graphics g = Graphics.FromImage(b))
                    {
                        g.Clear(Color.FromArgb(18, 25, 36));
                        g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                        g.DrawImage(img, new Rectangle(0, 0, b.Width, b.Height));
                    }
                    b.Save(dest, ImageFormat.Jpeg);
                }
            }
        }

        // All writes go to unique new files. Source paths are only ever opened for reading.
        public ImportReport Import(City city, string[] files, Action<int, int> progress)
        {
            city.Validate();
            var report = new ImportReport();
            var original = Photos;
            var updated = new List<Photo>(Photos);
            var existing = updated.Where(p => p.city.id == city.id)
                                  .ToDictionary(p => p.hash, p => p);
            string folder = CityFolder(city);
            Directory.CreateDirectory(SafePath(folder));
            for (int i = 0; i < files.Length; i++)
            {
                string source = files[i];
                string ext = Path.GetExtension(source).ToLowerInvariant();
                string id = Guid.NewGuid().ToString("N");
                var p = new Photo { id = id, city = city, name = Path.GetFileName(source),
                    file = folder + "/" + id + ext, thumb = "thumbs/" + id + ".jpg",
                    added = DateTime.UtcNow.ToString("o") };
                bool copied = false;
                try
                {
                    if (!Supported(ext))
                        throw new InvalidDataException("不支持此格式");
                    using (var input = File.OpenRead(source))
                    {
                        using (var sha = SHA256.Create())
                            p.hash = Convert.ToBase64String(sha.ComputeHash(input));
                        Photo old;
                        if (existing.TryGetValue(p.hash, out old) && File.Exists(SafePath(old.file)))
                        {
                            if (!old.removed) { report.skipped++; continue; }
                            var restored = new Photo { id = old.id, city = old.city, name = old.name,
                                file = old.file, thumb = old.thumb, hash = old.hash, added = p.added, favorite = old.favorite };
                            updated[updated.IndexOf(old)] = restored;
                            existing[p.hash] = restored;
                            report.added++;
                            continue;
                        }
                        if (input.Length == 0) throw new InvalidDataException("空文件");
                        input.Position = 0;
                        using (FileStream output = new FileStream(SafePath(p.file), FileMode.CreateNew))
                        {
                            copied = true;
                            input.CopyTo(output);
                        }
                    }
                    if (Video(ext)) p.thumb = p.file;
                    else if (ext == ".webp")
                    {
                        byte[] h = new byte[16];
                        using (var stream = File.OpenRead(SafePath(p.file))) stream.Read(h, 0, h.Length);
                        if (Encoding.ASCII.GetString(h, 0, 4) != "RIFF" || Encoding.ASCII.GetString(h, 8, 7) != "WEBPVP8")
                            throw new InvalidDataException("WebP 文件无效");
                        p.thumb = p.file; // WebView2 decodes WebP natively.
                    }
                    else WriteThumbnail(SafePath(p.file), SafePath(p.thumb));
                    if (existing.ContainsKey(p.hash)) updated.Remove(existing[p.hash]);
                    updated.Add(p);
                    existing[p.hash] = p;
                    report.added++;
                }
                catch (Exception ex)
                {
                    if (copied)
                    {
                        try { File.Delete(SafePath(p.file)); File.Delete(SafePath(p.thumb)); } catch (IOException) { }
                    }
                    report.failed++;
                    if (report.firstError == null) report.firstError = p.name + "（" + ex.Message + "）";
                }
                finally { progress(i + 1, files.Length); }
            }
            if (report.added > 0)
            {
                Photos = updated;
                try { Save(); }
                catch { Photos = original; throw; }
            }
            if(report.failed>0) PruneCityFolders();
            return report;
        }
    }
}
