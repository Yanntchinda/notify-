(function(){
  var root = document.getElementById("tvx-root"); if(!root) return;
  if(root.dataset.tvxBound) return; root.dataset.tvxBound="1";
  var $  = function(s){return root.querySelector(s)};
  var $$ = function(s){return Array.prototype.slice.call(root.querySelectorAll(s))};

  /* ---------- CONFIG / BRANCHEMENT BACKEND ---------- */
  var cfg = {
    heroImage: "",                                 // photo optionnelle (chemin) — par défaut : scène SVG
    onGuest:  function(){},                        // visiteur  -> ex. location.href="cotation.html"
    onLogin:  function(email,pass,remember){ return Promise.resolve({ok:true}); },  // signInWithEmailAndPassword
    onSignup: function(d){ return Promise.resolve({ok:true}); },                    // createUserWithEmailAndPassword
    onReset:  function(email){ return Promise.resolve({ok:true}); },                // sendPasswordResetEmail
    onSuccess:function(mode){}                     // après connexion/inscription -> redirection
  };
  window.TravexLogin = {
    config:function(o){ for(var k in o) cfg[k]=o[k]; if(o.heroImage) loadHero(); },
    setLang:function(l){ applyLang(l); },
    show:function(n){ show(n); }
  };

  /* ---------- TRADUCTIONS ---------- */
  var T = {
    fr:{welcome:"Bienvenue chez",featTitle:"Solutions multimodales pour vos expéditions",featText:"Véhicules, camions, engins (BTP / CTP), conteneurs complets (FCL) et marchandises en groupage (LCL)",info1:"De la prise en charge du lieu où se trouve votre véhicule",infoCountries:"(Belgique, Allemagne, France, Suisse, etc.)",info2:"jusqu’au port d’arrivée.",service:"Transport maritime de véhicules",from:"Belgique · France · Allemagne",to:"Afrique & Moyen-Orient",door:"Du lieu de prise en charge jusqu’au port de destination.",guest:"Continuer en tant que visiteur",guestSub:"Obtenir une cotation instantanée sans créer de compte",create:"Créer un compte",createSub:"S’inscrire pour accéder à son espace client",login:"Se connecter",loginSub:"Accéder à mon espace client",back:"Retour",loginLead:"Accédez à votre espace client Travex.",signupLead:"Enregistrez vos références pour demander vos cotations plus vite.",email:"Adresse e-mail",password:"Mot de passe",name:"Nom complet",phone:"Téléphone / WhatsApp",remember:"Se souvenir de moi",forgot:"Mot de passe oublié ?",loginBtn:"Se connecter",signupBtn:"Créer mon compte",noAcc:"Pas encore de compte ?",haveAcc:"Déjà un compte ?",eEmail:"Entrez une adresse e-mail valide.",ePass:"Le mot de passe doit contenir au moins 6 caractères.",eName:"Entrez votre nom complet.",ePhone:"Entrez un numéro de téléphone valide.",okLogin:"Connexion réussie.",okSignup:"Compte créé avec succès.",resetAsk:"Entrez d’abord votre e-mail ci-dessus.",resetSent:"Un lien de réinitialisation a été envoyé.",guestMsg:"Mode visiteur activé."},
    en:{welcome:"Welcome to",featTitle:"Multimodal solutions for your shipments",featText:"Vehicles, trucks, machinery, full containers (FCL) and groupage shipments (LCL)",info1:"From pick-up — wherever your vehicle is located",infoCountries:"(Belgium, Germany, France, Switzerland, etc.)",info2:"to the port of arrival.",service:"Vehicle shipping by sea",from:"Belgium · France · Germany",to:"Africa & Middle East",door:"From the pick-up location to the destination port.",guest:"Continue as a guest",guestSub:"Get an instant quote without creating an account",create:"Create an account",createSub:"Sign up to access your client area",login:"Log in",loginSub:"Access my client area",back:"Back",loginLead:"Access your Travex client area.",signupLead:"Save your details to request quotes faster.",email:"Email address",password:"Password",name:"Full name",phone:"Phone / WhatsApp",remember:"Remember me",forgot:"Forgot password?",loginBtn:"Log in",signupBtn:"Create my account",noAcc:"No account yet?",haveAcc:"Already have an account?",eEmail:"Enter a valid email address.",ePass:"Password must be at least 6 characters.",eName:"Enter your full name.",ePhone:"Enter a valid phone number.",okLogin:"Logged in successfully.",okSignup:"Account created successfully.",resetAsk:"Enter your email above first.",resetSent:"A reset link has been sent.",guestMsg:"Guest mode enabled."},
    de:{welcome:"Willkommen bei",featTitle:"Multimodale Lösungen für Ihre Transporte",featText:"Fahrzeuge, Lkw, Maschinen, Komplettladungen im Container (FCL) und Sammelgut (LCL)",info1:"Abholung dort, wo sich Ihr Fahrzeug befindet",infoCountries:"(Belgien, Deutschland, Frankreich, die Schweiz usw.)",info2:"bis zum Zielhafen.",service:"Seetransport von Fahrzeugen",from:"Belgien · Frankreich · Deutschland",to:"Afrika & Naher Osten",door:"Vom Abholort bis zum Zielhafen.",guest:"Als Gast fortfahren",guestSub:"Sofort ein Angebot erhalten, ohne ein Konto zu erstellen",create:"Konto erstellen",createSub:"Registrieren, um auf den Kundenbereich zuzugreifen",login:"Anmelden",loginSub:"Zu meinem Kundenbereich",back:"Zurück",loginLead:"Greifen Sie auf Ihren Travex-Kundenbereich zu.",signupLead:"Speichern Sie Ihre Angaben für schnellere Angebote.",email:"E-Mail-Adresse",password:"Passwort",name:"Vollständiger Name",phone:"Telefon / WhatsApp",remember:"Angemeldet bleiben",forgot:"Passwort vergessen?",loginBtn:"Anmelden",signupBtn:"Konto erstellen",noAcc:"Noch kein Konto?",haveAcc:"Bereits ein Konto?",eEmail:"Geben Sie eine gültige E-Mail-Adresse ein.",ePass:"Das Passwort muss mindestens 6 Zeichen haben.",eName:"Geben Sie Ihren vollständigen Namen ein.",ePhone:"Geben Sie eine gültige Telefonnummer ein.",okLogin:"Erfolgreich angemeldet.",okSignup:"Konto erfolgreich erstellt.",resetAsk:"Geben Sie zuerst oben Ihre E-Mail ein.",resetSent:"Ein Link zum Zurücksetzen wurde gesendet.",guestMsg:"Gastmodus aktiviert."}
  };
  var lang="fr"; try{ lang=localStorage.getItem("travex_lang")||"fr"; }catch(e){}
  if(!T[lang]) lang="fr";

  function applyLang(l){
    if(!T[l]) return; lang=l; try{localStorage.setItem("travex_lang",l)}catch(e){}
    $$("[data-i]").forEach(function(el){ var v=T[l][el.getAttribute("data-i")]; if(v) el.textContent=v; });
    $$("[data-tvx=lang] button").forEach(function(b){ b.classList.toggle("tvx-on", b.getAttribute("data-l")===l); });
  }
  $$("[data-tvx=lang] button").forEach(function(b){ b.addEventListener("click",function(){ applyLang(b.getAttribute("data-l")); }); });

  /* ---------- NAVIGATION ---------- */
  function show(n){
    $$(".tvx-screen").forEach(function(s){ s.classList.toggle("tvx-on", s.getAttribute("data-screen")===n); });
    $$(".tvx-msg").forEach(function(m){ m.className="tvx-msg"; m.textContent=""; });
    root.scrollIntoView && root.scrollIntoView({block:"start"});
  }
  $$("[data-go]").forEach(function(b){ b.addEventListener("click",function(){ show(b.getAttribute("data-go")); }); });
  $$("[data-eye]").forEach(function(b){ b.addEventListener("click",function(){
    var i=$("[data-f="+b.getAttribute("data-eye")+"]"); i.type = i.type==="password" ? "text" : "password"; }); });

  /* ---------- HERO PHOTO (optionnelle) ---------- */
  function loadHero(){
    if(!cfg.heroImage) return;                     // pas de photo -> on garde la scène SVG
    var img=$("[data-tvx=photo]"), hero=$("[data-tvx=hero]");
    if(!img||!hero) return;
    img.onload=function(){ hero.classList.add("tvx-has-photo"); };
    img.onerror=function(){ hero.classList.remove("tvx-has-photo"); };
    img.src=cfg.heroImage;
  }
  loadHero();

  /* ---------- UTILITAIRES ---------- */
  function toast(m){ var t=$("[data-tvx=toast]"); t.textContent=m; t.classList.add("tvx-show"); clearTimeout(toast._t); toast._t=setTimeout(function(){t.classList.remove("tvx-show")},2600); }
  function flash(k,type,msg){ var m=$("[data-msg="+k+"]"); m.className="tvx-msg tvx-"+type; m.textContent=msg; }
  function okEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()); }
  function val(n){ return $("[data-f="+n+"]").value; }

  /* ---------- ACTIONS ---------- */
  $("[data-act=guest]").addEventListener("click",function(){ toast(T[lang].guestMsg); cfg.onGuest(); cfg.onSuccess("guest"); });

  $("[data-form=login]").addEventListener("submit",function(e){
    e.preventDefault();
    var email=val("lEmail"), pass=val("lPass");
    if(!okEmail(email)) return flash("login","err",T[lang].eEmail);
    if(pass.length<6)   return flash("login","err",T[lang].ePass);
    var btn=e.target.querySelector(".tvx-btn"); btn.disabled=true;
    Promise.resolve(cfg.onLogin(email.trim(),pass,$("[data-f=remember]").checked)).then(function(r){
      if(r&&r.ok){ flash("login","ok",T[lang].okLogin); cfg.onSuccess("user"); } else flash("login","err",(r&&r.error)||"Error");
    }).catch(function(err){ flash("login","err",(err&&err.message)||"Error"); }).then(function(){ btn.disabled=false; });
  });

  $("[data-form=signup]").addEventListener("submit",function(e){
    e.preventDefault();
    var d={name:val("sName").trim(),email:val("sEmail").trim(),phone:val("sPhone").trim(),pass:val("sPass")};
    if(d.name.length<2) return flash("signup","err",T[lang].eName);
    if(!okEmail(d.email)) return flash("signup","err",T[lang].eEmail);
    if(d.phone.replace(/\D/g,"").length<8) return flash("signup","err",T[lang].ePhone);
    if(d.pass.length<6) return flash("signup","err",T[lang].ePass);
    var btn=e.target.querySelector(".tvx-btn"); btn.disabled=true;
    Promise.resolve(cfg.onSignup(d)).then(function(r){
      if(r&&r.ok){ flash("signup","ok",T[lang].okSignup); cfg.onSuccess("user"); } else flash("signup","err",(r&&r.error)||"Error");
    }).catch(function(err){ flash("signup","err",(err&&err.message)||"Error"); }).then(function(){ btn.disabled=false; });
  });

  $("[data-act=forgot]").addEventListener("click",function(e){
    e.preventDefault();
    var email=val("lEmail");
    if(!okEmail(email)) return flash("login","err",T[lang].resetAsk);
    Promise.resolve(cfg.onReset(email.trim())).then(function(){ flash("login","ok",T[lang].resetSent); });
  });

  applyLang(lang);
})();

/* ===== EXEMPLE DE BRANCHEMENT (à adapter, puis décommenter) =====
TravexLogin.config({
  heroImage: "hero.jpg",
  onGuest:  function(){ location.href = "cotation.html"; },
  onLogin:  function(email,pass){ return firebase.auth().signInWithEmailAndPassword(email,pass).then(function(){return {ok:true}}).catch(function(e){return {ok:false,error:e.message}}); },
  onSignup: function(d){ return firebase.auth().createUserWithEmailAndPassword(d.email,d.pass).then(function(){return {ok:true}}).catch(function(e){return {ok:false,error:e.message}}); },
  onReset:  function(email){ return firebase.auth().sendPasswordResetEmail(email); },
  onSuccess:function(mode){ location.href = "accueil.html"; }
});
================================================================ */