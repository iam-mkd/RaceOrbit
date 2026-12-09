import {spawnSync} from 'node:child_process';
const need={ffmpeg:'ffmpeg not found on PATH — install FFmpeg to run the encode gate',ffprobe:'ffprobe not found on PATH — install FFmpeg (it ships ffprobe) to run the encode gate'};
for(const [cmd,message] of Object.entries(need)){
 if(spawnSync(cmd,['-version']).error?.code==='ENOENT'){console.error(message);process.exit(1);}
}
