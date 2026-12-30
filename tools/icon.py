import struct,zlib
from pathlib import Path
w=h=96
rows=[]
for y in range(h):
    row=bytearray()
    for x in range(w):
        c=(19,30,22)
        if 16<=x<80 and 19<=y<81:
            c=(117,155,72) if y<40 else (132,94,58)
            if x>50 and y>=40:c=(97,68,43)
            if (x//8+y//8)%4==0:c=tuple(max(0,k-12) for k in c)
        row.extend(c)
    rows.append(b'\0'+row)
def chunk(t,d):
    return struct.pack('>I',len(d))+t+d+struct.pack('>I',zlib.crc32(t+d)&0xffffffff)
Path('watch/src/common/icon.png').write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(b''.join(rows)))+chunk(b'IEND',b''))
