#!/usr/bin/env python3
import pathlib
root=pathlib.Path(__file__).parent
parts=sorted((root/'index-parts').glob('index.part*.txt'))
(root/'index.html').write_bytes(b''.join(p.read_bytes() for p in parts))
print('assembled', len(parts), 'parts')
