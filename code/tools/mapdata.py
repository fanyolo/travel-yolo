"""Build the offline display names, country labels and vector paths."""
import json, sys, zipfile
from pathlib import Path
from babel import Locale
root=Path(__file__).resolve().parents[2]
build=root/'.build'
out=root/'code/web/assets'
sys.path[:0]=[str(p) for p in build.glob('pyshp*.whl')]
def write(name,obj):
    (out/name).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')),encoding='utf8')

def cities():
    zh=Locale.parse('zh_Hans').territories
    en=Locale.parse('en').territories
    country={v:en.get(k,k) for k,v in zh.items()}
    local=dict(x.split(':') for x in """
    13308620:宝安 7283386:常熟 13405906:罗湖 1791351:武昌 1786455:沂水 7602670:诸城 1789176:肥城
    1809412:古丽 1931681:维多利亚城 1804586:莱阳 1813206:大冶 2050970:昆都仑 1784055:庄河
    2050971:青山 1815463:长治 1812621:东村 2036075:凌源 1800519:明光 2035513:盘山 1806096:胶州
    2033675:新民 1794140:泗水 12492662:绵竹 1808747:和村 1785462:枣阳 1808106:洪江 1794794:寿光
    1792260:瓦房店 1786546:钟祥 1818506:将军澳 1801455:枝江 1808981:韩城 2036106:辽中
    1810458:高密 1787031:兖州 1798632:平阴 7304020:凤凰 1817990:安丘 1799823:南桥 1798900:彭泽
    12277239:云龙 1785716:邳州 1794479:莱西 1803364:临朐 12492660:龙陵 2036670:富拉尔基
    1806988:华阴 1819873:粉岭 1815669:昌乐 10942183:如皋 1793899:睢城 1788268:绣林
    """.split())
    rows=json.loads((out/'cities.json').read_text(encoding='utf8'))
    for r in rows:
        if r[2].startswith('中国'):
            if r[0] in local and r[1]!=local[r[0]]:r[5],r[1]=r[5] or r[1],local[r[0]]
        elif r[2] in country:
            r[2]=country[r[2]]
            if r[5]:r[1],r[5]=r[5],r[1]
    write('cities.json',rows)
    print(len(rows),'cities')
def vectors():
    import shapefile
    labels=[]
    for r in shapefile.Reader(str(build/'countries.zip')).records():
        if r.LABEL_Y is None or r.ADMIN in ('Hong Kong S.A.R.','Macao S.A.R.'):continue
        short={"People's Republic of China":"China","United States of America":"United States"}
        labels.append([short.get(r.NAME_EN,r.NAME_EN),round(r.LABEL_Y,4),round(r.LABEL_X,4),r.MIN_LABEL or 1])
    labels.sort(key=lambda r:r[3])
    write('countries.json',labels)
    for name,src in [('borders','lines'),('coast','shore')]:
        if src=='shore' and not zipfile.is_zipfile(build/'shore.zip'):src='coast50'
        lines=[]
        with shapefile.Reader(str(build/(src+'.zip'))) as data:
            for shape in data.shapes():
                parts=list(shape.parts)+[len(shape.points)]
                for a,b in zip(parts,parts[1:]):
                    # Quantized, short runs permit skipping offscreen areas at high zoom.
                    for start in range(a,b-1,96):
                        pts=shape.points[start:min(b,start+97)]
                        lines.append([round(n*10000) for point in pts for n in point])
        write(name+'.json',lines)
        print(name,len(lines))
if __name__=='__main__':
    if 'cities' in sys.argv:cities()
    if 'vectors' in sys.argv:vectors()
