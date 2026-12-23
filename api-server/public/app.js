// Enhancement only: language toggle for static shell labels.
// Lists, detail, search, filter and pagination are server-rendered and
// work fully without JS (native links and GET forms).
(function(){
 var L={bn:{title:"বাংলাদেশ জিও",browse:"ব্রাউজ",city:"সিটি কর্পোরেশন",municipality:"পৌরসভা",massgraves:"গণকবর",postcodes:"পোস্টকোড",thanas:"থানা",eyebrow:"উন্মুক্ত তথ্য · Open Data",heroTitle:"বাংলাদেশের প্রতিটি গ্রাম, এক জায়গায়",heroSub:"বিভাগ থেকে গ্রাম পর্যন্ত — জনসংখ্যা, খানা, অবস্থানসহ সম্পূর্ণ প্রশাসনিক তথ্য।",searchPh:"গ্রাম, ইউনিয়ন, উপজেলা খুঁজুন… যেমন: তালশহর",search:"খুঁজুন",try:"চেষ্টা করুন:",footer:"তথ্যসূত্র"},
 en:{title:"Bangladesh Geo",browse:"Browse",city:"City Corporations",municipality:"Municipalities",massgraves:"Mass Graves",postcodes:"Postcodes",thanas:"Thanas",eyebrow:"Open Data",heroTitle:"Every village of Bangladesh, in one place",heroSub:"Division to village — complete administrative data with population, households and location.",searchPh:"Search village, union, upazila… e.g. Talshahar",search:"Search",try:"Try:",footer:"Sources"}};
 var lang=localStorage.getItem("geo-lang")||"bn";
 function apply(){
  document.documentElement.lang=lang;
  document.querySelectorAll("[data-i18n]").forEach(function(el){var k=el.getAttribute("data-i18n");if(L[lang][k])el.textContent=L[lang][k];});
  document.querySelectorAll("[data-i18n-ph]").forEach(function(el){var k=el.getAttribute("data-i18n-ph");if(L[lang][k])el.placeholder=L[lang][k];});
  var b=document.getElementById("langToggle");if(b)b.textContent=lang==="bn"?"EN":"বাং";
 }
 var btn=document.getElementById("langToggle");
 if(btn)btn.addEventListener("click",function(){lang=lang==="bn"?"en":"bn";localStorage.setItem("geo-lang",lang);apply();});
 apply();
})();
