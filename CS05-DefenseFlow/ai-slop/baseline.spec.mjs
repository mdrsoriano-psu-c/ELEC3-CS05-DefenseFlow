import {test} from 'node:test';import assert from 'node:assert/strict';import {validateWindow,overlap} from './baseline.js';
import {windowContract} from '../docs/window-contract.js';windowContract(test,assert,validateWindow,overlap);
