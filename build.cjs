'use strict';
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const page=read('panel.html').replace('/*__CORE__*/',()=>read('core.js')).replace('/*__UI__*/',()=>read('ui.js'));
fs.writeFileSync(path.join(__dirname,'RateProof.html'),page,'utf8');
