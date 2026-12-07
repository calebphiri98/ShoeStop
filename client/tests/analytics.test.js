import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifySource} from '../src/analytics/source.js';
const origin='https://shoemaster1.vercel.app';
test('campaign tags override missing or conflicting referrers',()=>{assert.equal(classifySource('WhatsApp','',origin),'WhatsApp');assert.equal(classifySource('ig','https://google.com',origin),'Instagram');});
test('recognizes social and search referrers',()=>{for(const [url,name] of [['https://l.facebook.com/','Facebook'],['https://l.instagram.com/','Instagram'],['https://www.google.co.uk/','Google'],['https://wa.me/','WhatsApp'],['https://www.tiktok.com/','TikTok']])assert.equal(classifySource('',url,origin),name);});
test('internal, missing and unrecognized referrers classified without retaining URLs',()=>{assert.equal(classifySource('',origin+'/shop',origin),'Direct / unknown');assert.equal(classifySource('unknown','',origin),'Direct / unknown');assert.equal(classifySource('private@example.com','https://example.com/private',origin),'Other referral');assert.equal(classifySource('constructor','',origin),'Direct / unknown');assert.equal(classifySource('','https://facebook.com.example.org/',origin),'Other referral');});
