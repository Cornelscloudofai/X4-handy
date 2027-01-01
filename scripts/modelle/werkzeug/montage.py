import sys
from PIL import Image
aus, sp, *l = sys.argv[1:]; sp=int(sp); l=[Image.open(p).convert('RGBA') for p in l]
w,h=l[0].size; r=(len(l)+sp-1)//sp; c=Image.new('RGB',(w*sp,h*r),(38,44,54))
for i,x in enumerate(l): c.paste(x,(w*(i%sp),h*(i//sp)),x)
c.save(aus)
