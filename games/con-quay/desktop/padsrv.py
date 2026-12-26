# The virtual Steam-style pad of pad.py, driven from stdin: "d a" presses, "u a" releases (a b x y lb rb start up down left right).
import fcntl, os, struct, sys
KEYS = {'a': 0x130, 'b': 0x131, 'x': 0x133, 'y': 0x134, 'lb': 0x136, 'rb': 0x137, 'start': 0x13b}
HAT = {'up': (17, -1), 'down': (17, 1), 'left': (16, -1), 'right': (16, 1)}
ABS = {0: (-32768, 32767), 1: (-32768, 32767), 2: (0, 255), 3: (-32768, 32767), 4: (-32768, 32767), 5: (0, 255), 16: (-1, 1), 17: (-1, 1)}
fd = os.open('/dev/uinput', os.O_WRONLY | os.O_NONBLOCK)
for ev in (1, 3): fcntl.ioctl(fd, 0x40045564, ev)
for b in (0x130, 0x131, 0x133, 0x134, 0x136, 0x137, 0x13a, 0x13b, 0x13c, 0x13d, 0x13e): fcntl.ioctl(fd, 0x40045565, b)
for a in ABS: fcntl.ioctl(fd, 0x40045567, a)
mx = [0] * 64; mn = [0] * 64
for a, (lo, hi) in ABS.items(): mn[a], mx[a] = lo, hi
os.write(fd, struct.pack('80sHHHHi', b'Microsoft X-Box 360 pad 0', 3, 0x28de, 0x11ff, 1, 0) + struct.pack('64i64i64i64i', *mx, *mn, *([0] * 128)))
fcntl.ioctl(fd, 0x5501)
def emit(t, c, v): os.write(fd, struct.pack('llHHi', 0, 0, t, c, v))
for line in sys.stdin:
    op, name = line.split()
    v = 1 if op == 'd' else 0
    if name in KEYS: emit(1, KEYS[name], v)
    else: emit(3, HAT[name][0], HAT[name][1] * v)
    emit(0, 0, 0)
fcntl.ioctl(fd, 0x5502)
