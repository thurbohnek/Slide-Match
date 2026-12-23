// scope.mjs – free(node): the names a piece of code uses but does not declare (used by names.mjs)
import * as A from 'acorn';import fs from 'fs';
export const names=p=>p.type==='Identifier'?[p.name]:p.type==='ObjectPattern'?p.properties.flatMap(q=>names(q.value||q.argument)):p.type==='ArrayPattern'?p.elements.filter(Boolean).flatMap(names):p.type==='AssignmentPattern'?names(p.left):p.type==='RestElement'?names(p.argument):[];
// free identifier references of a node: [{name,start,end,write,short}]
export function free(root){const out=[];
 const hoist=(n,s)=>{ // var+function names of a block
  const v=x=>{if(!x||typeof x!=='object')return;if(Array.isArray(x))return x.forEach(v);if(!x.type)return;if(x.type==='VariableDeclaration'&&x.kind==='var')x.declarations.forEach(d=>names(d.id).forEach(k=>s.add(k)));if(/Function/.test(x.type))return;for(const k in x)if(k!=='type')v(x[k])};v(n)};
 const blk=(list,s)=>list.forEach(x=>{if(x.type==='VariableDeclaration'&&x.kind!=='var')x.declarations.forEach(d=>names(d.id).forEach(k=>s.add(k)));if(x.type==='FunctionDeclaration'||x.type==='ClassDeclaration')s.add(x.id.name)});
 const pat=(p,sc,w)=>{if(!p)return;switch(p.type){case'Identifier':if(w)ref(p,sc,true);return;case'ObjectPattern':p.properties.forEach(q=>{if(q.type==='RestElement')return pat(q.argument,sc,w);if(q.computed)go(q.key,sc);pat(q.value,sc,w)});return;case'ArrayPattern':p.elements.forEach(e=>pat(e,sc,w));return;case'AssignmentPattern':pat(p.left,sc,w);go(p.right,sc);return;case'RestElement':pat(p.argument,sc,w);return;default:go(p,sc)}};
 const ref=(n,sc,w,short)=>{for(const s of sc)if(s.has(n.name))return;out.push({name:n.name,start:n.start,end:n.end,write:!!w,short:!!short})};
 const go=(n,sc)=>{if(!n)return;if(Array.isArray(n))return n.forEach(x=>go(x,sc));if(!n.type)return;
  switch(n.type){
  case'Identifier':return ref(n,sc);
  case'FunctionDeclaration':case'FunctionExpression':case'ArrowFunctionExpression':{const s=new Set();if(n.type==='FunctionExpression'&&n.id)s.add(n.id.name);n.params.forEach(p=>names(p).forEach(k=>s.add(k)));if(n.type!=='ArrowFunctionExpression')s.add('arguments');hoist(n.body,s);const c=[s,...sc];n.params.forEach(p=>pat(p,c));if(n.body.type==='BlockStatement'){blk(n.body.body,s);n.body.body.forEach(x=>go(x,c))}else go(n.body,c);return}
  case'BlockStatement':{const s=new Set();blk(n.body,s);return n.body.forEach(x=>go(x,[s,...sc]))}
  case'SwitchStatement':{go(n.discriminant,sc);const s=new Set();n.cases.forEach(c=>blk(c.consequent,s));return n.cases.forEach(c=>{go(c.test,[s,...sc]);go(c.consequent,[s,...sc])})}
  case'ForStatement':{const s=new Set();if(n.init?.type==='VariableDeclaration')blk([n.init],s);const c=[s,...sc];go(n.init,c);go(n.test,c);go(n.update,c);return go(n.body,c)}
  case'ForOfStatement':case'ForInStatement':{const s=new Set();if(n.left.type==='VariableDeclaration'){blk([n.left],s);}const c=[s,...sc];if(n.left.type==='VariableDeclaration')n.left.declarations.forEach(d=>pat(d.id,c));else pat(n.left,c,true);go(n.right,c);return go(n.body,c)}
  case'CatchClause':{const s=new Set(n.param?names(n.param):[]);go(n.body,[s,...sc]);return}
  case'VariableDeclaration':return n.declarations.forEach(d=>{pat(d.id,sc);go(d.init,sc)});
  case'AssignmentExpression':pat(n.left,sc,true);if(n.left.type==='Identifier'&&0);return go(n.right,sc);
  case'UpdateExpression':return n.argument.type==='Identifier'?ref(n.argument,sc,true):go(n.argument,sc);
  case'MemberExpression':go(n.object,sc);if(n.computed)go(n.property,sc);return;
  case'Property':if(n.computed)go(n.key,sc);if(n.shorthand)return ref(n.value,sc,false,true);return go(n.value,sc);
  case'MethodDefinition':case'PropertyDefinition':if(n.computed)go(n.key,sc);return go(n.value,sc);
  case'ClassDeclaration':case'ClassExpression':go(n.superClass,sc);return go(n.body.body,sc);
  case'LabeledStatement':return go(n.body,sc);case'BreakStatement':case'ContinueStatement':return;
  case'ImportExpression':return go(n.source,sc);case'MetaProperty':return;
  default:for(const k in n)if(k!=='type'&&n[k]&&typeof n[k]==='object')go(n[k],sc)}};
 go(root,[]);return out}
export function load(f){const src=fs.readFileSync(f,'utf8');const ast=A.parse(src,{ecmaVersion:'latest',sourceType:'module'});return{src,ast}}
export function decls(list){const L=[];list.forEach((n0,i)=>{const n=n0.type==='ExportNamedDeclaration'&&n0.declaration?n0.declaration:n0;const o={i,n,n0,exp:n0!==n};if(n.type==='FunctionDeclaration'||n.type==='ClassDeclaration'){o.k='fn';o.d=[n.id.name]}else if(n.type==='VariableDeclaration'){o.k=n.kind;o.d=n.declarations.flatMap(d=>names(d.id))}else{o.k=n.type;o.d=[]}o.refs=free(n);L.push(o)});return L}
