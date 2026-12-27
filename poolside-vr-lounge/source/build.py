"""Puts page.html, sim.js, main.js and assets.json together into ../index.html. Needs only Python."""
import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
r=lambda f:open(f,encoding='utf-8').read()
h=r('page.html').replace('/*SIM*/',r('sim.js')).replace('/*ASSETS*/','const A='+r('assets.json')+';').replace('/*MAIN*/',r('main.js'))
open('../index.html','w',encoding='utf-8').write(h);print('index.html written,',len(h)//1024,'KB')
