# A virtual XInput pad through /dev/uinput, named like the one Steam Input creates on Linux / Steam Deck (28de:11ff).
# Presses A, then d-pad down, then pushes the left stick right. No packages needed.
import fcntl, os, struct, time
EV_SYN, EV_KEY, EV_ABS = 0, 1, 3
BTN = [0x130, 0x131, 0x133, 0x134, 0x136, 0x137, 0x13a, 0x13b, 0x13c, 0x13d, 0x13e]
ABS = {0: (-32768, 32767), 1: (-32768, 32767), 2: (0, 255), 3: (-32768, 32767), 4: (-32768, 32767), 5: (0, 255), 16: (-1, 1), 17: (-1, 1)}
fd = os.open('/dev/uinput', os.O_WRONLY | os.O_NONBLOCK)
for ev in (EV_KEY, EV_ABS): fcntl.ioctl(fd, 0x40045564, ev)
for b in BTN: fcntl.ioctl(fd, 0x40045565, b)
for a in ABS: fcntl.ioctl(fd, 0x40045567, a)
mx = [0] * 64; mn = [0] * 64
for a, (lo, hi) in ABS.items(): mn[a], mx[a] = lo, hi
os.write(fd, struct.pack('80sHHHHi', b'Microsoft X-Box 360 pad 0', 3, 0x28de, 0x11ff, 1, 0) + struct.pack('64i64i64i64i', *mx, *mn, *([0] * 128)))
fcntl.ioctl(fd, 0x5501)
def emit(t, c, v): os.write(fd, struct.pack('llHHi', 0, 0, t, c, v))
def sync(): emit(0, 0, 0)
time.sleep(1.2)
for t, c, v in ((EV_KEY, 0x130, 1), (EV_ABS, 17, 1), (EV_ABS, 0, 32000)):
    emit(t, c, v); sync(); time.sleep(0.7); emit(t, c, 0); sync(); time.sleep(0.3)
time.sleep(1)
fcntl.ioctl(fd, 0x5502)
