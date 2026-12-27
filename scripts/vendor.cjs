const {copyFileSync} = require('node:fs');
const packages = {
 'codemirror':['lib/codemirror.js','lib/codemirror.css','mode/sql/sql.js','addon/hint/show-hint.js','addon/hint/show-hint.css','addon/hint/sql-hint.js','addon/edit/closebrackets.js','addon/edit/matchbrackets.js'],
 'sql.js':['dist/sql-wasm.js','dist/sql-wasm.wasm']
};
for (const [name,files] of Object.entries(packages)){
 const pkg = 'node_modules/'+name+'/';
 for(const f of files)copyFileSync(pkg+f,'vendor/'+f.split('/').pop());
 copyFileSync(pkg+'LICENSE','vendor/'+name+'.LICENSE');
}
