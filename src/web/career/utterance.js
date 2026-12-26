function utterance(box,speaker,words,make,messenger,advance){
   box.classList.add('utterance')
   if(advance)box.replaceChildren()
   if(speaker)make('b',box,'speaker',speaker)
   if(messenger)make('i',box,'messenger')
   make('span',box,'words',words)
   if(advance)make('i',box,'carry')
   return box
  }
