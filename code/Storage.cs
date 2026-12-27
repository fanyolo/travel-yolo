using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace TravelYolo
{
    public sealed partial class Library
    {
        public sealed class Archive
        {
            public int version;
            public string app;
            public List<Photo> items;
        }
        static bool Video(string ext) { return new[]{".mp4",".webm",".mov",".m4v"}.Contains(ext); }
        static bool Supported(string ext)
        {
            return Video(ext) || new[]{".jpg",".jpeg",".png",".gif",".bmp",".webp"}.Contains(ext);
        }
        static string CityFolder(City city)
        {
            string label=Regex.Replace(city.name,@"[^\p{L}\p{N}-]","_");
            return "photos/" + city.id + "_" + label.Substring(0, Math.Min(label.Length,32));
        }
        static string Digest(Stream stream)
        {
            using(var sha=SHA256.Create()) return Convert.ToBase64String(sha.ComputeHash(stream));
        }
        static void CheckId(string id)
        {
            if(id==null || !Regex.IsMatch(id,@"\A[a-f0-9]{32}\z")) throw new InvalidDataException("无效的媒体编号。");
        }
        // Only generated media paths are eligible for backup or permanent removal.
        string Owned(string relative, Photo p, bool thumb)
        {
            CheckId(p.id);
            string path=SafePath(relative);
            string ext=Path.GetExtension(path);
            if(thumb ? relative!="thumbs/"+p.id+".jpg" :
                !Supported(ext) || !relative.StartsWith("photos/"+p.city.id+"_",StringComparison.Ordinal) ||
                relative.Count(ch=>ch=='/')!=2 || relative.Contains("\\") || !relative.EndsWith("/"+p.id+ext,StringComparison.Ordinal))
                throw new InvalidDataException("文件路径与相册记录不匹配。");
            for(string f=path;f!=Root;f=Path.GetDirectoryName(f))
            {
                if(f==null || (File.Exists(f) || Directory.Exists(f)) && (File.GetAttributes(f)&FileAttributes.ReparsePoint)!=0)
                    throw new InvalidDataException("请使用数据文件夹中的实际文件。");
            }
            return path;
        }

        // Delete only empty, direct children managed by this library. Removed
        // records still own their media until the user explicitly purges them.
        void PruneCityFolders(IEnumerable<Photo> purged=null)
        {
            string parent=Path.Combine(Root,"photos");
            var referenced=new HashSet<string>(Photos.Select(p=>Path.GetDirectoryName(SafePath(p.file))),StringComparer.OrdinalIgnoreCase);
            string[] folders;
            try
            {
                if(((File.GetAttributes(Root)|File.GetAttributes(parent)) & FileAttributes.ReparsePoint)!=0)return;
                // At purge time inspect just the directories of the validated items.
                folders=purged==null ? Directory.GetDirectories(parent) :
                    purged.Select(p=>Path.GetDirectoryName(SafePath(p.file))).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();
            }
            catch(IOException){return;}
            catch(UnauthorizedAccessException){return;}
            string cities=null;
            foreach(var folder in folders)
            {
                if(referenced.Contains(folder))continue;
                var match=Regex.Match(Path.GetFileName(folder),@"\A([0-9]{3,10}|p[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})_([\p{L}\p{N}_-]{1,32})\z");
                if(!match.Success)continue;
                try
                {
                    if((File.GetAttributes(folder)&FileAttributes.ReparsePoint)!=0 ||
                       Directory.EnumerateFileSystemEntries(folder).Any())continue;
                    string cityId=match.Groups[1].Value;
                    if(purged==null && cityId[0]!='p')
                    {
                        if(cities==null)cities=File.ReadAllText(Path.Combine(Program.Root,@"code\web\assets\cities.json"));
                        string prefix="[\""+cityId+"\",\"";
                        int start=cities.IndexOf(prefix,StringComparison.Ordinal);
                        if(start<0)continue;
                        int end=cities.IndexOf(']',start);
                        if(end<0)continue;
                        var row=Serializer().Deserialize<object[]>(cities.Substring(start,end-start+1));
                        if(row==null||row.Length<6)continue;
                        var expected=Path.GetFileName(folder);
                        if(!new[]{row[1],row[5]}.Any(n=>!String.IsNullOrEmpty(n as string) &&
                           CityFolder(new City{id=cityId,name=(string)n})=="photos/"+expected))continue;
                    }
                    // Non-recursive deletion also protects files created while checking.
                    Directory.Delete(folder,false);
                }
                catch(IOException){} // In use or no longer empty. Retry on a later launch.
                catch(UnauthorizedAccessException){}
                catch(ArgumentException){}
            }
        }

        public void ChangeMany(string[] ids, string action)
        {
            if(ids==null || ids.Length==0 || (action!="remove" && action!="restore" && action!="purge"))
                throw new InvalidOperationException("请选择文件。");
            var selected=new HashSet<string>(ids,StringComparer.Ordinal);
            var items=Photos.Where(p=>selected.Contains(p.id)).ToList();
            bool fromTrash=action!="remove";
            if(items.Count!=selected.Count || selected.Count!=ids.Length || items.Any(p=>p.removed!=fromTrash))
                throw new InvalidOperationException("所选文件状态已变化，请重新选择。");

            // Validate the whole selection first, then replace the index once.
            if(action!="purge")
            {
                foreach(var p in items)p.removed=!fromTrash;
                try { Save(); }
                catch { foreach(var p in items)p.removed=fromTrash; throw; }
                return;
            }
            var paths=new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach(var p in items)
            {
                paths.Add(Owned(p.file,p,false));
                if(p.thumb!=p.file)paths.Add(Owned(p.thumb,p,true));
            }
            var remaining=Photos.Where(p=>!selected.Contains(p.id)).ToList();
            if(remaining.Any(p=>paths.Contains(SafePath(p.file))||paths.Contains(SafePath(p.thumb))))
                throw new InvalidOperationException("其他相册记录仍在使用选中的文件。");

            var original=Photos;
            var moved=new Dictionary<string,string>();
            try
            {
                foreach(var source in paths.Where(File.Exists))
                {
                    string temp=source+"."+Guid.NewGuid().ToString("N")+".pending";
                    File.Move(source,temp);
                    moved.Add(temp,source);
                }
                Photos=remaining;
                Save();
            }
            catch
            {
                Photos=original;
                foreach(var kv in moved) File.Move(kv.Key,kv.Value);
                throw;
            }
            // Purge files only after committing the catalogue. Never touch source paths.
            int failures=0;
            foreach(var temp in moved.Keys)
            {
                try { File.Delete(temp); }
                catch(IOException) { failures++; }
                catch(UnauthorizedAccessException) { failures++; }
            }
            PruneCityFolders(items);
            File.Copy(index,index+".bak",true);
            if(failures>0)throw new IOException("相册记录已删除，有 "+failures+" 个临时文件未能清理，请检查数据文件夹。");
        }

        public void ExportBackup(string destination, Action<int,int> progress)
        {
            string full=Path.GetFullPath(destination);
            if(!full.EndsWith(".zip",StringComparison.OrdinalIgnoreCase) ||
                full.StartsWith(Root+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("请选择 data 以外的位置，文件扩展名为 .zip。");
            string temp=full+"."+Guid.NewGuid().ToString("N")+".tmp";
            try
            {
                using(var fs=new FileStream(temp,FileMode.CreateNew,FileAccess.Write))
                using(var zip=new ZipArchive(fs,ZipArchiveMode.Create))
                {
                    var manifest=new Archive{version=1,app="travel-yolo",items=Photos};
                    using(var w=new StreamWriter(zip.CreateEntry("travel-yolo.json").Open(),new UTF8Encoding(false)))
                        w.Write(Serializer().Serialize(manifest));
                    int i=0;
                    foreach(var p in Photos)
                    {
                        using(var input=File.OpenRead(Owned(p.file,p,false)))
                        using(var output=zip.CreateEntry("media/"+p.id,CompressionLevel.NoCompression).Open())
                        {
                            if(CopyDigest(input,output,input.Length)!=p.hash)
                                throw new InvalidDataException("文件已改变，请检查 "+p.name);
                        }
                        progress(++i,Photos.Count);
                    }
                }
                if(File.Exists(full))File.Replace(temp,full,null,true);
                else File.Move(temp,full);
            }
            finally { if(File.Exists(temp))File.Delete(temp); }
        }
        static string CopyDigest(Stream from,Stream to,long length)
        {
            byte[] bytes=new byte[131072];
            using(var hash=SHA256.Create())
            {
                int n;
                while((n=from.Read(bytes,0,bytes.Length))>0)
                {
                    length-=n;
                    if(length<0) throw new InvalidDataException("备份文件大小不正确。");
                    hash.TransformBlock(bytes,0,n,bytes,0);
                    to.Write(bytes,0,n);
                }
                if(length!=0) throw new InvalidDataException("备份文件不完整。");
                hash.TransformFinalBlock(bytes,0,0);
                return Convert.ToBase64String(hash.Hash);
            }
        }
        public int ImportBackup(string source,Action<int,int> progress)
        {
            var original=Photos;
            var incoming=new List<Photo>();
            var files=new List<string>();
            var existing=Photos.ToDictionary(p=>p.city.id+":"+p.hash,p=>p);
            var ids=new HashSet<string>();
            try
            {
                using(var fs=File.OpenRead(source))
                using(var zip=new ZipArchive(fs,ZipArchiveMode.Read))
                {
                    Archive data;
                    var entry=zip.GetEntry("travel-yolo.json");
                    if(entry==null || entry.Length>128*1024*1024)
                        throw new InvalidDataException("请选择 travel-yolo 导出的 ZIP 备份。");
                    using(var r=new StreamReader(entry.Open(),Encoding.UTF8))
                        data=Serializer().Deserialize<Archive>(r.ReadToEnd());
                    if(data==null||data.app!="travel-yolo"||data.version!=1||data.items==null ||
                       data.items.Count+1!=zip.Entries.Count)
                        throw new InvalidDataException("备份版本不支持或文件不完整。");
                    int count=0;
                    foreach(var p in data.items)
                    {
                        CheckId(p.id);
                        if(!ids.Add(p.id)||p.city==null||String.IsNullOrWhiteSpace(p.name)||p.name.Length>300)
                            throw new InvalidDataException("备份中有无效记录。");
                        p.city.Validate();
                        var content=zip.GetEntry("media/"+p.id);
                        string ext=Path.GetExtension(p.file).ToLowerInvariant();
                        DateTime parsed;
                        if(!Supported(ext)||content==null||content.Length<=0||content.Length>fs.Length||
                           !DateTime.TryParse(p.added,out parsed))throw new InvalidDataException("备份内容无效。");
                        string key=p.city.id+":"+p.hash;
                        if(existing.ContainsKey(key))
                        {
                            using(var input=content.Open())
                                if(CopyDigest(input,Stream.Null,content.Length)!=p.hash)throw new InvalidDataException("备份校验失败。");
                        }
                        else
                        {
                            // Never extract paths from an archive. Derive fresh destinations from validated fields.
                            string group=CityFolder(p.city);
                            p.id=Guid.NewGuid().ToString("N");
                            p.file=group+"/"+p.id+ext;
                            p.thumb=Video(ext)||ext==".webp"?p.file:"thumbs/"+p.id+".jpg";
                            string target=Owned(p.file,p,false);
                            Directory.CreateDirectory(SafePath(group));
                            using(var input=content.Open())
                            using(var output=new FileStream(target,FileMode.CreateNew,FileAccess.Write))
                            {
                                files.Add(target);
                                if(CopyDigest(input,output,content.Length)!=p.hash)
                                    throw new InvalidDataException("备份校验失败，未合并任何文件。");
                            }
                            if(p.thumb!=p.file)
                            {
                                var thumb=Owned(p.thumb,p,true);
                                files.Add(thumb);
                                WriteThumbnail(target,thumb);
                            }
                            existing.Add(key,p);
                            incoming.Add(p);
                        }
                        progress(++count,data.items.Count);
                    }
                }
                if(incoming.Count>0)
                {
                    Photos=Photos.Concat(incoming).ToList();
                    Save();
                }
                return incoming.Count;
            }
            catch
            {
                Photos=original;
                foreach(var f in files) if(File.Exists(f))File.Delete(f);
                PruneCityFolders();
                throw;
            }
        }
    }
}
