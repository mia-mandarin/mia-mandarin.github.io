Blender (5.x) scripts for the homepage video cabinet and disc in `static/images/cabinet/`.

    blender -b -P cab.py -- 12.8 closed closed.png 2616 130
    blender -b -P cab.py -- 12.8 open open.png 2560 110
    blender -b -P cab.py -- 3.6 closed closed-small.png 1164 110
    blender -b -P cab.py -- 3.6 open open-small.png 1080 110
    blender -b -P disc.py -- disc.png 640

Then `cwebp -q 84`. The page cuts `closed` into rows, so a new number of drawers (`ROWS`) also needs new offsets in `assets/css/home.css`.
