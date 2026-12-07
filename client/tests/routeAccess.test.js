import {test} from 'node:test';
import assert from 'node:assert/strict';
import {routeAccess} from '../src/context/routeAccess.js';
const access=(requiredRole,user,loading=false)=>routeAccess({requiredRole,user,loading});
test('restored session cannot render protected content while checking',()=>{assert.deepEqual(access('admin',{role:'admin'},true),{kind:'loading'});assert.deepEqual(access('customer',null,true),{kind:'loading'});});
test('anonymous users are sent to the matching login page',()=>{assert.deepEqual(access('admin',null),{kind:'redirect',to:'/admin/login'});assert.deepEqual(access('customer',null),{kind:'redirect',to:'/login'});});
test('roles can only access their own dashboard',()=>{assert.deepEqual(access('admin',{role:'customer'}),{kind:'redirect',to:'/dashboard'});assert.deepEqual(access('customer',{role:'admin'}),{kind:'redirect',to:'/admin'});assert.deepEqual(access('admin',{role:'admin'}),{kind:'allow'});assert.deepEqual(access('customer',{role:'customer'}),{kind:'allow'});});
test('unknown roles cannot render protected content',()=>{assert.deepEqual(access('admin',{role:'owner'}),{kind:'redirect',to:'/admin/login'});});
