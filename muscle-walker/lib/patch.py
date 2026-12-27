"""Changes mujoco.js (4.2.0, Apache 2.0) so it never builds functions from text, which strict pages block."""
import pathlib
p = pathlib.Path(__file__).with_name("mujoco.js")
s = p.read_text()


def swap(a, b):
    global s
    assert s.count(a) == 1, a
    s = s.replace(a, b)


swap("let[args,invokerFnBody]=createJsInvoker(argTypes,isClassMethodFunc,returns,isAsync);var invokerFn=new Function(...args,invokerFnBody)(...closureArgs);",
     "var invokerFn=function(...a){checkArgCount(a.length,minArgs,expectedArgCount,humanName,throwBindingError);"
     "var d=needsDestructorStack?[]:null,wired=[];"
     "if(isClassMethodFunc)wired.push(argTypes[1].toWireType(d,this));"
     "for(var i=0;i<expectedArgCount;++i)wired.push(argTypes[i+2].toWireType(d,a[i]));"
     "var rv=cppInvokerFunc(cppTargetFunc,...wired);"
     "if(needsDestructorStack)runDestructors(d);"
     "else for(var i=isClassMethodFunc?1:2;i<argTypes.length;++i)if(argTypes[i].destructorFunction!==null)argTypes[i].destructorFunction(wired[i-(isClassMethodFunc?1:2)]);"
     "if(returns)return argTypes[0].fromWireType(rv)};")
swap("var invokerFunction=new Function(...params,functionBody)(...args);",
     "var invokerFunction=(obj,func,destructorsRef,args)=>{var a=[],o=0;"
     "for(var i=0;i<argCount;++i){a.push(types[i].readValueFromPointer(args+o));o+=types[i].argPackAdvance}"
     "var rv=kind===1?new func(...a):kind===0?func.call(obj,...a):func.call(...a);"
     "if(!retType.isVoid)return emval_returnValue(retType,destructorsRef,rv)};")
p.write_text("/* Modified from @mujoco/mujoco 4.2.0 by patch.py: no functions built from text. */\n" + s)
