let generator;
self.onmessage=async ({data:messages})=>{
  try{
    if(!generator){
      self.postMessage({status:'Downloading model on first use…'});
      const {pipeline,env}=await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.2/dist/transformers.min.js');
      env.allowLocalModels=false;
      env.backends.onnx.wasm.numThreads=1;
      generator=await pipeline('text-generation','HuggingFaceTB/SmolLM2-360M-Instruct',{device:'wasm',dtype:'q4',progress_callback:p=>{
        if(p.status==='progress'&&Number.isFinite(p.progress))self.postMessage({status:'Loading '+p.file.split('/').pop()+' · '+Math.round(p.progress)+'%'});
      }});
    }
    self.postMessage({status:'Generating locally…'});
    const result=await generator(messages,{max_new_tokens:180,do_sample:false});
    const answer=result[0].generated_text.at(-1).content.trim();
    if(!answer)throw Error('Empty response');
    self.postMessage({answer});
  }catch(error){self.postMessage({error:error.message || String(error)});}
};
