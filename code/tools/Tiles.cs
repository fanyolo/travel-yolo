// Split the two NASA equirectangular textures for lazy loading in WebGL.
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
class Tiles {
    static void Main() {
        var jpg=ImageCodecInfo.GetImageEncoders().First(c=>c.FormatID==ImageFormat.Jpeg.Guid);
        using(var settings=new EncoderParameters(1)) {
            settings.Param[0]=new EncoderParameter(Encoder.Quality,94L);
            foreach(string name in new[]{"day","night"}) {
                string dir=@"code\web\assets\tiles\"+name;
                Directory.CreateDirectory(dir);
                using(var source=new Bitmap(@".build\"+name+".jpg")) {
                    int tile=source.Width/20;
                    if(tile*20!=source.Width || tile*10!=source.Height) throw new Exception("Incorrect dimensions");
                    Console.WriteLine("{0}: {1} x {2}",name,source.Width,source.Height);
                    for(int y=0;y<10;y++)for(int x=0;x<20;x++) {
                        using(var b=source.Clone(new Rectangle(x*tile,y*tile,tile,tile),PixelFormat.Format24bppRgb))
                            b.Save(Path.Combine(dir,(y*20+x)+".jpg"),jpg,settings);
                    }
                }
            }
        }
    }
}
