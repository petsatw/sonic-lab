// A large physical render must not hold up playback requests on the portal.
import {parentPort,workerData} from 'node:worker_threads'
import library from '../instruments/library.cjs'
import {renderLine} from '../montage/live.mjs'
const x=renderLine(library.byId(workerData.patch.id),workerData)
parentPort.postMessage(x,[x.buffer])
