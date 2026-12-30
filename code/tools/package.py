"""Build a clean portable ZIP. Only application files are allowed in this package."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import sys
root=Path(__file__).resolve().parents[2]
target=root/'travel-yolo-Windows-x64.zip'
exe=root/'.build/package/travel-yolo.exe'
if not exe.is_file():
    raise SystemExit("Build with code/build.ps1 -Package first.")
paths=[root/'README.md',root/'使用说明.md']
for base in ['code','code/tools','code/web','code/runtime','code/web/assets']:
    paths.extend(p for p in (root/base).iterdir() if p.is_file() and p.suffix.lower() in {
        '.cs','.ps1','.md','.py','.ico','.manifest','.js','.css','.html','.json','.jpg','.png','.vol','.dll','.txt'})
for name in ['day','night']:
    paths.extend(root/'code/web/assets/tiles'/name/(str(i)+'.jpg') for i in range(200))
temp=target.with_suffix('.zip.tmp')
with ZipFile(temp,'w',compression=ZIP_DEFLATED,compresslevel=6) as package:
    package.write(exe,'travel-yolo.exe')
    for path in sorted(paths):
        if not path.resolve().is_relative_to(root) or path.is_symlink():
            raise ValueError(path)
        package.write(path,path.relative_to(root).as_posix())
with ZipFile(temp) as package:
    assert package.testzip() is None
    names=package.namelist()
    assert 'README.md' in names
    assert all(p.startswith('code/') or p in {'travel-yolo.exe','README.md','使用说明.md'} for p in names)
    assert not any('library.json' in p or p.startswith('data/') for p in names)
    print(len(names),'files verified')
temp.replace(target)
print(target,target.stat().st_size)
