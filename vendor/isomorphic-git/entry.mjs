import { Buffer } from 'buffer/';
import {currentBranch,listBranches,log} from 'isomorphic-git';
self.Buffer = Buffer;
self.git = {currentBranch,listBranches,log};
