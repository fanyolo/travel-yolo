"""Regenerate code/web/assets/cities.json from the GeoNames cities15000 archive on Windows."""
from pathlib import Path
from collections import Counter
import ctypes
import sys
import re
import json
import zipfile
from babel import Locale

provinces = "中国 安徽 浙江 江西 江苏 吉林 青海 福建 黑龙江 河南 河北 湖南 湖北 新疆 西藏 甘肃 广西 - 贵州 辽宁 内蒙古 宁夏 北京 上海 山西 山东 陕西 - 天津 云南 广东 海南 四川 重庆".split()
territories = dict(Locale.parse('zh_Hans').territories)
territories.update(HK="中国香港",MO="中国澳门",TW="中国台湾")
fixed = dict(line.split(':') for line in """
1816670:北京 1796236:上海 1809858:广州 1806776:惠州 1785623:昆山 1151254:普吉岛 745044:伊斯坦布尔 1795565:深圳 1815286:成都 1814906:重庆 1790630:西安
1792947:天津 1791247:武汉 1808926:杭州 1799962:南京 1804651:昆明 1813253:丽江 1814093:大理
1529102:乌鲁木齐 1280737:拉萨 1819729:香港 1821274:澳门 1668341:台北 1850147:东京 1853909:大阪
1835848:首尔 1609350:曼谷 1880252:新加坡 5128581:纽约 5368361:洛杉矶 5391959:旧金山
2643743:伦敦 2988507:巴黎 2147714:悉尼 2158177:墨尔本 292223:迪拜 1819729:香港
""".split())

def simplified(s):
    buf = ctypes.create_unicode_buffer(len(s) * 2 + 2)
    ctypes.windll.kernel32.LCMapStringW(0x804,0x02000000,s,-1,buf,len(buf))
    return buf.value

def localize(a):
    ident,name,en,other = a[:4]
    cn = a[8]=='CN'
    names = [simplified(n) for n in [name] + other.split(',') if re.fullmatch(r'[\u4e00-\u9fff]{2,14}',n)]
    count = Counter(n.removesuffix('市') if len(n)>2 else n for n in names)
    if ident in fixed:
        return fixed[ident]
    if not count:
        return name if cn else en
    return max(count, key=lambda s: (count[s] + 1.2*(cn and s+'市' in names) - 3*(len(s)<2) - 2*(s.startswith('中国')), -len(s)))

def make(path):
    lines=zipfile.ZipFile(path).read("cities15000.txt").decode("utf8").splitlines()
    result=[]
    for line in lines:
        a=line.split('\t')
        cc=a[8]
        region=territories.get(cc,cc)
        if cc=='CN' and a[10]:
            region=provinces[int(a[10])]
            region="中国" if region in ("北京","上海","天津","重庆") else "中国 · "+region
        label=localize(a)
        en=a[2].replace("UEruemqi","Urumqi")
        if a[0]=='1529102': en += ' Wulumuqi'
        rank=int(a[14])+(2000000 if a[7]=='PPLC' else 350000 if a[7]=='PPLA' else 0)
        result.append([a[0],label,region,round(float(a[4]),5),round(float(a[5]),5),en if en!=label else "",rank])
    result.sort(key=lambda c:-c[6])
    target=Path(__file__).resolve().parents[1]/'web/assets/cities.json'
    target.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(len(result), 'cities')
    print(' '.join(r[1]+'/'+r[5] for r in result if r[6]>2000000 and r[2].startswith("中国")))

if __name__ == "__main__":
    make(sys.argv[1])

