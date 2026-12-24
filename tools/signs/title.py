"""The name of the game over the first menu. python3 title.py OUT.png
(the lettering: Lilita One, https://fonts.google.com/specimen/Lilita+One, SIL Open Font License, installed from npm @fontsource/lilita-one)"""
import cairocffi as cairo, math, sys, random
W,H=1140,600; S=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); c=cairo.Context(S); c.set_line_join(1); c.set_line_cap(1)
hx=lambda h:tuple(int(h[i:i+2],16)/255 for i in (1,3,5)); INK='#1c1f3d'
def glow(x,y,r,col,a):
    g=cairo.RadialGradient(x,y,0,x,y,r); g.add_color_stop_rgba(0,*hx(col),a); g.add_color_stop_rgba(.45,*hx(col),a*.35); g.add_color_stop_rgba(1,*hx(col),0); c.set_source(g); c.arc(x,y,r,0,7); c.fill()
def cord(t): return 70+46*math.sin(math.pi*t)*1.25+14*math.sin(3*math.pi*t)
def lantern(x,y,w,h,col,dark,sign=''):
    glow(x,y+h*.55,w*1.7,'#ffb35c',.75)
    c.set_source_rgb(*hx(INK)); c.set_line_width(5); c.move_to(x,y-20); c.line_to(x,y); c.stroke()
    def body():
        c.new_path(); c.move_to(x-w*.30,y+8); c.curve_to(x-w*.62,y+h*.22,x-w*.62,y+h*.78,x-w*.30,y+h-8); c.line_to(x+w*.30,y+h-8); c.curve_to(x+w*.62,y+h*.78,x+w*.62,y+h*.22,x+w*.30,y+8); c.close_path()
    body(); g=cairo.RadialGradient(x,y+h*.55,w*.05,x,y+h*.5,w*.75); g.add_color_stop_rgb(0,*hx('#fff0b8')); g.add_color_stop_rgb(.45,*hx(col)); g.add_color_stop_rgb(1,*hx(dark)); c.set_source(g); c.fill()
    c.save(); body(); c.clip(); c.set_source_rgba(*hx(dark),.55); c.set_line_width(3)
    for i in range(1,8):
        yy=y+h*i/8; c.move_to(x-w,yy); c.curve_to(x-w*.3,yy+7,x+w*.3,yy+7,x+w,yy); c.stroke()
    c.restore(); body(); c.set_source_rgb(*hx(INK)); c.set_line_width(6); c.stroke()
    for yy in (y,y+h-14):
        c.rectangle(x-w*.33,yy,w*.66,14); c.set_source_rgb(*hx('#2b2f52')); c.fill_preserve(); c.set_source_rgb(*hx(INK)); c.set_line_width(4); c.stroke()
    c.move_to(x,y+h); c.line_to(x,y+h+26); c.set_source_rgb(*hx('#ffcf5e')); c.set_line_width(7); c.stroke()
    if sign:
        c.select_font_face('Noto Sans CJK JP',0,1); c.set_font_size(w*.52); e=c.text_extents(sign); c.move_to(x-e[2]/2-e[0],y+h*.5-e[3]/2-e[1]); c.text_path(sign); c.set_source_rgb(*hx('#fff6dc')); c.set_line_width(9); c.stroke_preserve(); c.set_source_rgb(*hx(INK)); c.fill()
# the string of lanterns
c.set_source_rgb(*hx(INK)); c.set_line_width(7); c.move_to(20,cord(0)-30)
for i in range(1,81): c.line_to(20+(W-40)*i/80,cord(i/80)-30)
c.stroke()
for i,(t,w,h,col,dk,s) in enumerate([(.07,62,74,'#ff6a4d','#b3262e',''),(.215,56,68,'#ffb84d','#c8641c',''),(.36,62,74,'#ff6a4d','#b3262e',''),(.80,56,68,'#ffb84d','#c8641c','')]): lantern(20+(W-40)*t,cord(t)-10,w,h,col,dk,s)
def word(t,x,y,size,top,bot):
    c.select_font_face('Lilita One'); c.set_font_size(size)
    c.move_to(x+7,y+12); c.text_path(t); c.set_source_rgba(0,0,0,.45); c.set_line_width(34); c.stroke()
    c.move_to(x,y); c.text_path(t); c.set_source_rgb(*hx(INK)); c.set_line_width(32); c.stroke()
    c.move_to(x,y); c.text_path(t); c.set_source_rgb(*hx('#ff7a4d')); c.set_line_width(13); c.stroke()
    c.move_to(x,y); c.text_path(t); g=cairo.LinearGradient(0,y-size*.72,0,y+6); g.add_color_stop_rgb(0,*hx(top)); g.add_color_stop_rgb(1,*hx(bot)); c.set_source(g); c.fill()
    return c.text_extents(t)[4]
c.set_source_rgba(0,0,0,0)
word('Lantern',44,372,252,'#fffbe9','#ffd58a'); word('Street',150,560,214,'#fffbe9','#ffc36b')
lantern(1020,250,150,188,'#ff6a4d','#b3262e','灯')
c.set_source_rgb(*hx(INK)); c.set_line_width(6); x=1020; t=(x-20)/(W-40); c.move_to(x,cord(t)-30); c.line_to(x,234); c.stroke()
S.write_to_png(sys.argv[1])
