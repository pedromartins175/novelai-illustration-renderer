"""sheet.py OUT.png IMG… – pictures two abreast on one sheet"""
import sys
from PIL import Image
o,*f=sys.argv[1:]; w,h=960,540; c=Image.new('RGB',(w*2,h*((len(f)+1)//2)))
for i,x in enumerate(f): c.paste(Image.open(x).convert('RGB').resize((w,h)),((i%2)*w,(i//2)*h))
c.save(o)
