"""Turn the caption track of an MP4 off by default, in place.

ffmpeg's MP4 writer always marks the first subtitle track as enabled, whatever disposition it
is given, and some players then show the captions over the picture. This clears the
"enabled" flag in the header of every text track. Nothing else in the file changes.

    python3 -m tools.captions_off out/neither-the-same-nor-another.mp4 [more.mp4 ...]
"""
import struct
import sys

TEXT_HANDLERS = (b'sbtl', b'text', b'subt')


def _boxes(f, start, end):
    pos = start
    while pos + 8 <= end:
        f.seek(pos)
        size, kind = struct.unpack('>I4s', f.read(8))
        head = 8
        if size == 1:
            size = struct.unpack('>Q', f.read(8))[0]
            head = 16
        elif size == 0:
            size = end - pos
        if size < head:
            raise ValueError('bad box at %d' % pos)
        yield pos, size, head, kind
        pos += size


def _child(f, box, kind):
    pos, size, head, _ = box
    for b in _boxes(f, pos + head, pos + size):
        if b[3] == kind:
            return b
    return None


def captions_off(path):
    """Clear the enabled flag of every text track; return how many tracks were changed."""
    changed = 0
    with open(path, 'r+b') as f:
        f.seek(0, 2)
        end = f.tell()
        for moov in _boxes(f, 0, end):
            if moov[3] != b'moov':
                continue
            for trak in _boxes(f, moov[0] + moov[2], moov[0] + moov[1]):
                if trak[3] != b'trak':
                    continue
                tkhd, mdia = _child(f, trak, b'tkhd'), _child(f, trak, b'mdia')
                hdlr = mdia and _child(f, mdia, b'hdlr')
                if not (tkhd and hdlr):
                    continue
                f.seek(hdlr[0] + hdlr[2] + 8)            # version and flags, pre_defined, then the type
                if f.read(4) not in TEXT_HANDLERS:
                    continue
                at = tkhd[0] + tkhd[2]
                f.seek(at)
                vf = struct.unpack('>I', f.read(4))[0]     # version (8 bits) and flags (24 bits)
                if vf & 1:
                    f.seek(at)
                    f.write(struct.pack('>I', vf & ~1))
                    changed += 1
    return changed


if __name__ == '__main__':
    for p in sys.argv[1:]:
        print('%s: %d caption track(s) turned off' % (p, captions_off(p)))
