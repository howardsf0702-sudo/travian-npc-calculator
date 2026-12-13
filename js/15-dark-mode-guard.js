(function(){
  try {
    localStorage.setItem('travianDarkMode','dark');
    document.documentElement.style.colorScheme='dark';
    if(document.body) document.body.classList.remove('light-mode');
    else document.addEventListener('DOMContentLoaded',function(){
      document.body.classList.remove('light-mode');
      document.documentElement.style.colorScheme='dark';
    },{once:true});
  } catch(e) {
    document.documentElement.style.colorScheme='dark';
  }
})();
