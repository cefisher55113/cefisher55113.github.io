//////////////////////////////////////////////////////////////////////////////////

// This script is always included first and defines most objects needed by most pages.
// Subsequent scripts may append to these objects or add their own for custom logic.
//
// All scripts should be marked as defer so that they are executed in order after the DOM is loaded.
// JS is global scope, so a list of defer scripts runs like one combined script file.
//
// This script runs framework.initialize(); as its last line so that certain variables will
// be available to handleGoogleCredentialResponse which is executed by google's accounts.google.com/gsi/client which
// is always the second second script included.
//
// Pages may then append as many defer scripts as desired but those scripts should only
// define objects. They should not execute. The last script added is always lastScript.js
// which just calls all the functions that have been added to the framework.initializers array.
// Your included scripts should append initializers to this array as needed. These are the 
// starting point of your scripts execution. They are always run once the DOM is loaded
// and once the site vars are initialized.

var framework = { 
 initializers : [] // push your script initialize functions to this array to be called after all js are loaded
 };
var site = {}; // will be overwritten from DOM during framework.initialize();
var topbar = { dom : {}, data : {} }; // will be populated during framework.initialize();
var sidebar = { dom : {}, data : {} }; // can be populated via sidebar.drawCloud(); and sidebar.drawNav();
var feedback = {};
var err = { msgs : [] }; // error message divs are pushed here
var util = { 
 dbgtxt : null, // debug text area, dynamically created at first use of util.dbg()
 bodyClosers : [] // array of functions to execute when the body receives an onclick event, used to close popups
 };
// see also, args{} below 

//////////////////////////////////////////////////////////////////////////////////
// prototypes

if (!Array.indexOf)
{
  Array.prototype.indexOf = function (obj, start)
  {
    for (var i = (start || 0); i < this.length; i++)
    { if (this[i] == obj) { return i; } }
    return -1;
  }
}

//////////////////////////////////////////////////////////////////////////////////
// framework

// site is primarly used as a store of read-only variables that are extracted
// from the datazone during initialize, but the initialize also configures the
// DOM with respect to framework concerns such as the topbar

framework.doInitializers = function()
{
  for (var i = 0; i < framework.initializers.length; i++)
  { 
    var func = framework.initializers[i];
    func();
  }
};

framework.initialize = function()
{
  //////////////////////////////////
  // get the site data from the back end

  var datazone = document.getElementById('datazone');
  if (datazone == null) { return; }
  site = util.parsed(datazone.innerHTML); // EXCEPTION: reading JSON from DOM
  if (site == null) { return; }

  //////////////////////////////////
  // configure the DOM
  
  var obj;

  if (site.description != '')
  {
    obj = document.createElement('meta');
    obj.name = 'description';
    obj.content = site.description;
    document.getElementsByTagName('head')[0].appendChild(obj);
  }
    
  // needed by mobile safari, see comment in util.callBodyClosers
  obj = document.getElementById('bodydiv');
  if (obj != null) { obj.onclick = function(){}; }

  obj = document.getElementById('navMenu');
  if (obj != null) { obj.onclick = topbar.toggleNavMenu; }
  topbar.dom.navMenu = obj;
  
  obj = document.getElementById('mainMenu');
  if (obj != null) { obj.onclick = topbar.showMainMenu; }
  topbar.dom.mainMenu = obj;
  
  obj = document.getElementById('mainPopup');
  topbar.dom.mainPopup = obj;
  
  obj = document.getElementById('topbarNav');
  topbar.dom.topbarNav = obj;

  if (site.loggedin)
  {
    obj = document.getElementById('userMenu');
    if (obj != null)
    { obj.onclick = topbar.showUserMenu; }
    topbar.dom.userMenu = obj;
    
    obj = document.getElementById('signOutButton');
    if (obj != null) { obj.onclick = topbar.signOut; }

    obj = document.getElementById('userMenuGraphic');
    obj.style.backgroundImage = 'url('+util.safeUrl(site.avatar)+')';
  }
  
  obj = document.getElementById('contactMeLink');
  if (obj != null) { obj.onclick = feedback.show; }

  // optionally enable google analytics
  if (site.trackingID != '')
  {
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', site.trackingID);
  }
  
  framework.initialize2();
};

framework.initialize2 = function()
{
  var url = "_framework/cmd_get_oo.php?pathname="+encodeURIComponent(window.location.pathname);
  util.ajax("Site Data",framework.process2,"GET",url);
};

framework.process2 = function(blob)
{
  var parsed = util.parsed(blob)
  if (parsed == null) { return; }
  
  topbar.data.navItems = parsed.navItems;
  if (topbar.dom.topbarNav != null)
  { topbar.drawTopbarNav(); }
  if (topbar.dom.mainPopup != null)
  { topbar.drawMainPopup(); }
};

//////////////////////////////////////////////////////////////////////////////////
// topbar

/////////////////////////////////////////
// render

topbar.drawTopbarNav = function()
{
  var items = topbar.data.navItems;
  
  for (var i = 0; i < items.length; i++)
  {
    if (items[i].levelMatched || items[i].lit)
    {
      var item = document.createElement('a');
      if (items[i].lit)
      { item.className = 'lit'; }
      item.href = items[i].href;
      item.textContent = items[i].text;
      topbar.dom.topbarNav.appendChild(item);
      item.data = { width : item.offsetWidth };
    }
  }
  
  var item = document.createElement('span');
  item.textContent = '...';    
  item.onclick = topbar.showMainMenu;
  item.style.display = 'none';
  topbar.dom.topbarNav.appendChild(item);
  topbar.dom.navExtra = item;
  
  topbar.data.numNavHidden = 0;
  topbar.setVisibility();
  window.addEventListener('resize', topbar.setVisibility);
};

topbar.setVisibility = function()
{
  var space = util.screen().width - 35;
  if (topbar.dom.mainMenu != null)
  { space -= topbar.dom.mainMenu.clientWidth; }
  if (topbar.dom.userMenu != null)
  { space -= topbar.dom.userMenu.clientWidth; }

  var items = topbar.dom.topbarNav.children; 
  if (topbar.dom.topbarNav.clientWidth > space)
  {
    // shrink
    topbar.dom.navExtra.style.display = 'inline';
    for (var i = items.length-1; i >= 0; i--)
    {
      if (items[i] != topbar.dom.navExtra && items[i].className != 'lit' && items[i].style.display != 'none')
      {
        items[i].style.display = 'none';
        topbar.data.numNavHidden++;
        if (topbar.dom.topbarNav.clientWidth <= space)
        { break; }
      }
    }
  }
  else if (topbar.data.numNavHidden > 0)
  {
    // grow
    for (var i = 0; i < items.length; i++)
    {
      if (items[i] != topbar.dom.navExtra)
      {
        if (items[i].style.display == 'none')
        {
          if (topbar.dom.topbarNav.clientWidth + items[i].data.width <= space)
          {
            items[i].style.display = 'inline';
            topbar.data.numNavHidden--;
            if (topbar.data.numNavHidden == 0)
            { break; }
          }
          else { break; }
        }
      }
    }
    if (topbar.data.numNavHidden == 0)
    { topbar.dom.navExtra.style.display = 'none'; }
  }  
};

topbar.drawMainPopup = function()
{
  var items = topbar.data.navItems;  
  for (var i = 0; i < items.length; i++)
  {
    var div = document.createElement('div');
    if (items[i].lit && items[i].indent > 0)
    { div.className = 'lit ind' + util.asInt(items[i].indent) }
    else if (items[i].lit)
    { div.className = 'lit'; }
    else if (items[i].indent > 0)
    { div.className = 'ind' + util.asInt(items[i].indent); }

    var item = document.createElement('a');
    item.href = items[i].href;
    item.textContent = items[i].text;

    topbar.dom.mainPopup.appendChild(div);
    div.appendChild(item);
  }  
};

/////////////////////////////////////////
// sign-in

// this has to be a global scope function to be set as data-callback
function handleGoogleCredentialResponse(response)
{
  console.log('handleGoogleCredentialResponse');
  util.clearNavElms();
  util.setNavElm('agent', window.navigator.userAgent);
  util.setNavElm('platform', window.navigator.platform);
  util.setNavElm('id_token', response.credential);
  util.safeAjax("Sign In", topbar.finishSignIn, "_framework/cmd_sign_in.php");
}

topbar.finishSignIn = function(blob)
{
  var parsed = util.parsed(blob, true);
  if (parsed == null) { return; }

  if (parsed.error == "Expired token." )
  { location.reload(); }  
  else if ( parsed.error != null )
  { err.show("Sign in failed. "+parsed.error); }
  else
  { location.reload(); }
};

topbar.signOut = function()
{
  util.navigateTo("_framework/cmd_sign_out.php");
};

/////////////////////////////////////////
// menus

topbar.toggleNavMenu = function(event)
{
  var sidebar = document.getElementById("sidebar");
  if (sidebar != null)
  {
    if (sidebar.className == "sideDynamic")
    { sidebar.className = ""; }
    else
    { sidebar.className = "sideDynamic"; }
  }    
};

/////////////////////////////////////////

topbar.showMainMenu = function(event)
{
  document.getElementById("mainPopup").style.display = "block";
  util.registerCloser(event, topbar.hideMainMenu);
};

topbar.hideMainMenu = function()  
{
  document.getElementById("mainPopup").style.display = "none";
  util.unregisterCloser(topbar.hideMainMenu);
};

/////////////////////////////////////////

topbar.showUserMenu = function(event)
{
  document.getElementById("userMenuHover").style.display = "none";
  document.getElementById("userPopup").style.display = "block"; 
  util.registerCloser(event, topbar.hideUserMenu);
};

topbar.hideUserMenu = function()  
{
  document.getElementById("userMenuHover").style.display = "";
  document.getElementById("userPopup").style.display = "none";
  util.unregisterCloser(topbar.hideUserMenu);
};

//////////////////////////////////////////////////////////////////////////////////
// sidebar

sidebar.drawCloud = function(sideCloud)
{
  sidebar.dom.sideCloud = document.getElementById("sideCloud");
  if (sidebar.dom.sideCloud != null)
  {
    for (var i=0; i<sideCloud.length; i++)
    {
      var span = document.createElement('span');
      span.className = 'size' + sideCloud[i].size;
      
      var link = document.createElement('a');
      link.href = sideCloud[i].href;
      link.textContent = sideCloud[i].text;
      
      span.appendChild(link);
      sidebar.dom.sideCloud.appendChild(span);      
      sidebar.dom.sideCloud.appendChild(document.createTextNode(' '));      
    }
    if (sideCloud.length > 0)
    { sidebar.dom.sideCloud.style.display = 'block'; }
  }
};

sidebar.drawNav = function(sideNav)
{
  sidebar.dom.sideNav = document.getElementById("sideNav");
  if (sidebar.dom.sideNav != null)
  {
    for (var i=0; i<sideNav.length; i++)
    {
      if (sideNav[i].divider)
      {
        sidebar.dom.sideNav.appendChild(document.createElement('hr'));      
      }
      else
      {       
        if (sideNav[i].href != null)
        {
          var div = document.createElement('div');
          sidebar.dom.sideNav.appendChild(div);      

          var link = document.createElement('a');
          link.href = sideNav[i].href;
          link.textContent = sideNav[i].text;
          if (sideNav[i].lit) { link.className = 'lit'; }
          if (sideNav[i].external) { link.target = '_blank'; }
          div.appendChild(link);
        }
        else if (sideNav[i].func != null && sidebar[sideNav[i].func] != null)
        {
          var div = document.createElement('div');
          sidebar.dom.sideNav.appendChild(div);      

          var link = document.createElement('span');
          link.onclick = sidebar[sideNav[i].func];
          link.className = 'jsLink';
          link.textContent = sideNav[i].text;
          div.appendChild(link);
        }              
      }
    }
  }
};

//////////////////////////////////////////////////////////////////////////////////
// feedback: let the user send a message to the admin

/* Display the feedback widget.
 */
feedback.show = function()
{
  // make sure we have a widget
  if (feedback.widget == null)
  {
    feedback.widget = document.getElementById("feedback");
    if (feedback.widget == null)
    {
      err.show('Feedback Widget not found.');
      return;
    }
    else
    {
      feedback.form = document.createElement('form');
      feedback.widget.appendChild(feedback.form);

      var div = document.createElement('div');
      feedback.form.appendChild(div);

      if (!site.loggedin)
      { div.appendChild(document.createTextNode("If you want a reply, you'll have to give me some contact information.")); }
      
      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = 'page';
      input.value = location.href;
      div.appendChild(input);
      
      textarea = document.createElement('textarea');
      textarea.name = 'feedback';
      textarea.id = 'feedbackArea';
      textarea.style.width = '100%';
      textarea.style.marginTop = '3px';
      textarea.style.marginBottom = '3px';
      div.appendChild(textarea);      
      util.makeGrowable("feedbackArea");

      if (!site.loggedin)
      {
        div.appendChild(document.createTextNode('Type "not a robot" in this box: '));
        
        input = document.createElement('input');
        input.type = 'text';
        input.name = 'robot';
        input.style.width = '120px';
        input.style.marginBottom = '10px';
        div.appendChild(input);      
      }  

      input = document.createElement('input');
      input.type = 'button';
      input.value = 'Nevermind';
      input.style.cssFloat = 'right';
      input.style.marginRight = '3px';
      input.onclick = feedback.dismiss;
      div.appendChild(input);      

      input = document.createElement('input');
      input.type = 'button';
      input.value = 'Send';
      input.style.cssFloat = 'right';
      input.style.marginRight = '3px';
      input.onclick = feedback.send;
      div.appendChild(input);      

      util.makeEnterActive(feedback.form, feedback.send);

      var sandbag = document.createElement('div');
      sandbag.style.clear = 'both';
      div.appendChild(sandbag);      
    }
  }
  
  // make sure it's fields are in good order
  err.clear();
  feedback.form.elements["feedback"].value = "";
  feedback.form.elements["feedback"].style.height = "175px";
  if (feedback.form.elements["robot"])
  { feedback.form.elements["robot"].value = ""; }
  
  // display it
  feedback.widget.style.display="block";
  util.scrollIntoViewIfNeeded(feedback.widget);
};

/* Attempt to send feedback to the db. Show error if not acceptable.
 */
feedback.send = function()
{
  err.clear();
  
  if ( util.isBadTxt(feedback.form.elements["feedback"],"message",65535,true) )
  { return; }

  if ( feedback.form.elements["robot"] 
    && feedback.form.elements["robot"].value.toLowerCase().indexOf("robot") < 0 )
  {
    err.show('You have to type in the "not a robot" box.', feedback.widget);
    feedback.form.elements["robot"].focus();
    return;
  }
  
  feedback.dismiss();
  util.safeAjax("Send Feeback", feedback.finish, "_framework/cmd_feedback_add.php", feedback.form );
};

/* Report the ajax response.
 */
feedback.finish = function(blob)
{
  var parsed = util.parsed(blob);
  if (parsed == null) { return; }

  err.show("Message Received.", feedback.widget);
};

/* Hide the feedback widget.
 */
feedback.dismiss = function()
{
  err.clear();
  feedback.widget.style.display='none';
};

//////////////////////////////////////////////////////////////////////////////////
// err: show an error message to the user

/* Add an error message, and scroll to it.
 */
err.show = function(msg, anchor)
{
  var errors = document.getElementById('errors');
  if (anchor == null && errors == null)
  {
    alert(msg);
    return;
  }

  var banner = document.createElement('div');
  banner.id = 'msg'+Math.random();
  banner.className = 'errMsg';
  err.msgs.push(banner);

  var closer = document.createElement('span');
  closer.textContent = '\u00D7';
  closer.className = 'errMsgX';
  closer.onclick = function() { err.close(banner.id); };
  banner.appendChild(closer);

  var text = document.createElement('span');
  text.textContent = msg;
  banner.appendChild(text);

  if (anchor != null)
  {
    anchor.parentNode.insertBefore(banner, anchor);
  }
  else
  {
    errors.appendChild(banner);
  }
  
  util.scrollIntoViewIfNeeded(banner);
};

/* Hide a specific error message
 */
err.close = function(id)
{
  if (id != null)
  {
    var obj = document.getElementById(id);
    if (obj != null)
    { obj.style.display = 'none'; }
  }
};

/* Hide any visible error messages. 
 */
err.clear = function()
{
  for (var i = err.msgs.length-1; i>=0; i--)
  {
    err.msgs[i].remove();
    err.msgs.pop();
  }
};

//////////////////////////////////////////////////////////////////////////////////
// util

/////////////////////////////////////////
// debugging

/* Debug function. Prints a message to an absolutely positioned textarea.
 * Creates the text area on first use.
 */
util.dbg = function(msg)
{
  if (util.dbgtxt == null)
  {
    util.dbgtxt = document.createElement('textarea');
    util.dbgtxt.style.position = 'absolute';
    util.dbgtxt.style.bottom = '0px';
    util.dbgtxt.style.left = '0px';
    util.dbgtxt.style.height = '120px';
    util.dbgtxt.style.width = '400px';
    document.body.appendChild(util.dbgtxt);
  }
  util.dbgtxt.value = msg + "\n" + util.dbgtxt.value;
};

/////////////////////////////////////////
// positions and dimensions

/* Returns an object {width,height} that is the pixel width and height of 
 * the visible space in the browser window.
 */
util.screen = function()
{
  var obj = { 'width' : 0, 'height' : 0};

  if (window.innerWidth) { obj.width = window.innerWidth; }
  else { obj.width = document.body.clientWidth; }
  
  if (window.innerHeight) { obj.height = window.innerHeight; }
  else { obj.height = document.body.clientHeight; }
  
  return obj;
};

util.scrollIntoViewIfNeeded = function(element)
{ 
  if (element.getBoundingClientRect().bottom > window.innerHeight) 
  { element.scrollIntoView(false); }

  if (element.getBoundingClientRect().top < 0)
  { element.scrollIntoView(); } 
};

/////////////////////////////////////////
// closing popups

/* Calls each function from the bodyClosers array. 
 * You don't have to manually specify this as the body's onclick event. 
 * It's added/removed when the first/last functions are registered/unregistered. 
 * However, on mobile safari, even if you have <body style="cursor: pointer;" onclick=""> 
 * you will still only get click events on divs, not on parts of the body visible, but without content. 
 * Thus you need <body><div id="bodydiv" onclick=""> with height: 100%; 
 * https://stackoverflow.com/questions/24077725/mobile-safari-sometimes-does-not-trigger-the-click-event
 */
util.callBodyClosers = function(event)
{
  for (var idx = 0; idx < util.bodyClosers.length; idx++)
  {
    (util.bodyClosers[idx])(event); // execute the function
  }    
};

/* Add a function to the list of body closers. 
 * If this is the first one, add callBodyClosers to the body's onclick event.
 */
util.registerCloser = function(event, func)
{
  // we have to tell the existing body closers about the event to close any open popups
  // then cancel the event so that it doesn't immediately close the popop we just raised
  util.callBodyClosers(event);
  util.cancel(event);
  
  // if this is the first then add the listener
  if ( util.bodyClosers.length == 0 )
  { util.addListener(document.body,'click',util.callBodyClosers); }
  
  // add this function to the bodyCloser list
  util.bodyClosers.push(func);
};

/* Remove a function from the list of body closers. 
 * If this is the last one, remove callBodyClosers from the body's onclick event.
 */
util.unregisterCloser = function(func)
{
  // remove this func from the bodyCloser list
  var idx = util.bodyClosers.indexOf(func);
  if ( idx != -1 )
  { util.bodyClosers.splice(idx, 1); } 
  
  // if there are none left then remove the listener
  if ( util.bodyClosers.length < 1 ) 
  { util.removeListener(document.body,'click',util.callBodyClosers); }
};

/////////////////////////////////////////
// general event handling

/* Tell the rest of the document that you've handled this event.
 * This can be called from within an event handler, or it can be assigned
 * as an event handler, in which case it simply kills the event.
 * If you don't cancel an event then it will continue to bubble down
 * to the bottom of the document and may fire other handlers.
 */
util.cancel = function(event)
{
  event = event || window.event;

  // prevent the default action of the event (like putting the cursor into a text box)
  event.returnValue = false;
  if ( event.preventDefault ) { event.preventDefault(); }

  // prevent other event handlers from firing
  event.cancelBubble = true;
  if ( event.stopPropagation ) { event.stopPropagation(); }

  return false;
};

/* Event registration. IE only supports bubbling, which means that when div2 is
 * inside div1 and they both have onclick registered and you click on them, then
 * div2 (i.e. the child, i.e. the top-most) fires first and unless you cancel()
 * div1 will fire second. Note that this doesn't apply to two absolutely positioned
 * elements that overlap. In that case if both are siblings then one is simply 
 * covering the other, so the bottom one won't see the event at all. 
 *
 * http://www.quirksmode.org/js/events_order.html
 *
 * @param obj  - the dom object that will register the event handler
 * @param kind - the kind of event you want handled, i.e. 'click'
 * @param func - the function that will do the handling
 */
util.addListener = function( obj, kind, func )
{
  if (obj.addEventListener)
  {
    // Firefox automatically maps 'this' to 'obj' inside func()
    // Firefox silently overwrites the previous listener when adding a duplicate
    // Firefox supports both bubbling and caputring, but we use bubbling to be compatible with IE
    obj.addEventListener(kind,func,false);
  }
  else
  {
    // IE doesn't map 'this' to 'obj' inside func() so we have to use call() to achieve that
    // IE doesn't overwrite the previous listener when adding a duplicate, so we must first try to remove before we try to add
    // IE only supports bubbling
    // http://www.quirksmode.org/blog/archives/2005/10/_and_the_winner_1.html
    // This stuff is very tricky. Failed many times before above made 'this' work in IE.
    
    // if it's already there, remove it first
    if ( obj["e"+kind+func] != null )
    { util.removeListener(obj,kind,func); }
    obj["e"+kind+func] = func;
    obj[kind+func] = function() { obj["e"+kind+func]( window.event ); }
    obj.attachEvent("on"+kind,obj[kind+func]);
  }
};

/* All listeners must be removed before objects are garbage collected else 
 * an IE bug will cause memory leaks.
 */
util.removeListener = function( obj, kind, func )
{
  if (obj.removeEventListener) // remove it the same way you added it
  { obj.removeEventListener(kind,func,false); }
  else
  {
    // only try to remove it if it's there
    if (obj[kind+func] != null)
    {
      obj.detachEvent("on"+kind,obj[kind+func]);
      obj[kind+func] = null;
      obj["e"+kind+func] = null;
    }
  }
};

/////////////////////////////////////////
// auto-grow a text area

/* See util.makeGrowable() for an easy use of this function.
 *
 * Grow a textarea in the vertical direction so that the text always fits.
 * http://www.cfchris.com/cfchris/index.cfm/2010/5/3/Textarea-Auto-Grow
 *
 * Here is an example usage:
 * <textarea name="myname" id="myid"></textarea>
 *  elm.onkeyup = function(){util.growTA(null,this);};
 *  elm.onpaste = function(){setTimeout(function(){util.growTA('myid');},100);};
 *  elm.onclick = function(){setTimeout(function(){util.growTA('myid');},7000);};
 * -- onpaste needs to be delayed because the textarea's height isn't modified until after the event
 * -- onpaste is only supported by some browsers, so we use delayed onclick as a failsafe 
 *
 * You can pass in either id or obj, depending on what you have available.
 * Min/Max are optional. 
 */
util.growTA = function(id,obj,min,max,bottomed)
{
  if ( min == null || min == -1 ) { min = 175; }
  if ( max == null || max == -1 ) { max = null; }
  if ( bottomed == null ) { bottomed == false; }
  
  if (obj == null) { obj = document.getElementById(id); }
  if (obj == null)
  {
    err.show("Invalid use of util.growTA("+id+")");  
    return;
  }

  if (max != null && obj.scrollHeight > max) // too big, stop working
  {
    // make sure it has a scrollbar
    if (obj.style.overflowY != "scroll")
    { obj.style.overflowY = "scroll"; }
    // ensure it is displaying at max height
    obj.style.height = util.asInt(max)+'px';
    return;
  }
  
  // to prevent jumpy-ness remove the scroll bar altogether
  if (obj.style.overflowY != "hidden")
  { obj.style.overflowY = "hidden"; }

  // giv it enough height
  var scrollH = obj.scrollHeight;
  if( scrollH > obj.style.height.replace(/[^0-9]/g,'') )
  {
    if ( scrollH < min )
    { scrollH = min; }
    if ( obj.style.height != scrollH+'px' )
    {
      // weird bug http://stackoverflow.com/questions/8341777/textarea-auto-resizer-resize-at-every-keypress-on-chrome
      var agent = window.navigator.userAgent.toLowerCase();
      if ( agent.indexOf("apple") >= 0 || agent.indexOf("firefox") >= 0 )
      { obj.style.height = util.asInt(scrollH-4)+'px'; }
      else
      { obj.style.height = util.asInt(scrollH)+'px'; }
      
      // now, check if cursor is at bottom of textarea
      if (bottomed && obj == document.activeElement)
      {
        var cursor = obj.selectionEnd;
        var val = obj.value;
        var len = val.length;

        // we want special scrolling only if the cursor is in the bottom
        // four rows, so we have to decide what index that maps to 
        
        var target = util.lookBackTarget( obj.value, len, len, 4, 75 );
        if ( cursor > target )
        {
          var x = window.pageXOffset;
          var y = obj.clientHeight+window.innerHeight;
          //console.log('scrollTo('+x+','+y+')');
          window.scrollTo(x,y);
        }
      }
    }
  }
};

/* Keep looking back until you find the target. I.e. at what pos must you be to be four lines back.
 * val -- to look back on
 * len -- original length of val
 * pos -- pos from which to start looking back, originally the len of val
 * within -- number of rows to look back
 * charsPerRow -- number of chars that fit on a row
 */
util.lookBackTarget = function(val,len,pos,within,charsPerRow)
{
  var target;
  var ary = util.lookBack( val, pos, charsPerRow );
  if ( ary[1] > -1 && ary[2] <= within ) // if there is a line break and the text after it is less than how far we would go back
  {
    within -= ary[2]; // reduce how far we would go back by this number of rows
    target = len - (len - ary[1] + charsPerRow*within) - 1; // cursor at last line break minus how much farther we need to go back
    if ( within > 0 )
    { target = util.lookBackTarget( ary[0], len, ary[1], within, charsPerRow ); }
  }
  else
  {
    target = pos - charsPerRow*within; // critical pos of cursor
  }
  return target;
};

/* Truncate val at pos, and find last line break. Then compute number of rows
 * of text after that last line break. Return [truncatedVal,newPos,numRows]
 */
util.lookBack = function(val,pos,charsPerRow)
{
  var ary = ['',-1,0]; // default not found
  if ( pos >= 0 )
  {
    ary[0] = val.substr(0,pos); // truncated value
    ary[1] = ary[0].lastIndexOf('\n'); // pos of last line break in truncated value
    if ( ary[1] >= 0 )
    { ary[2] = Math.ceil((pos-ary[1])/charsPerRow); } // number of rows filled by text after last line break
  }
  return ary;
};

/* Programatically add event listeners to the identified textarea.
 */
util.makeGrowable = function(id,min,max,bottomed,startGrown)
{
  var obj = document.getElementById(id);
  if (obj == null)
  {
    err.show("Invalid use of util.makeGrowable("+id+")");
    return;
  }
  if ( min == null ) { min = -1; }
  if ( max == null ) { max = -1; }
  if ( bottomed == null ) { bottomed = false; }

  // onpaste is only supported by some browsers, so the 7s delayed onclick is a failsafe 
  // I don't remember why the onpaste needs the 0.1s delay, I assume the data doesn't 
  // arrive in time on some browsers.
  util.addListener(obj,'keyup',function(){util.growTA('',obj,min,max,bottomed);});
  util.addListener(obj,'paste',function(){setTimeout(function(){util.growTA(id,null,min,max,bottomed);},100);});
  util.addListener(obj,'click',function(){setTimeout(function(){util.growTA(id,null,min,max,bottomed);},7000);});

  // if it's not the correct width yet, then you shouldn't start grown
  if (startGrown == null || startGrown == true)
  { util.growTA('',obj,min,max,bottomed); }
};

/////////////////////////////////////////
// watch text inputs

/* Return true if the user was trying to type the crlf.
 */
util.crlf = function(event)
{
  event = event || window.event;
  if ( event.keyCode == 10 || event.keyCode == 13 )
  { return true; }
  else { return false; }
};

/* Return true if the user was trying to type the tab.
 */
util.tab = function(event)
{
  event = event || window.event;
  if ( event.keyCode == 9 )
  { return true; }
  else { return false; }
};

/* If the keypress is enter then execute the provided function.
 * Example usage: 
 * <input type="text" name="data"/>
 * elm.onkeypress = function(event){ return util.enterkey(event,yourFunction); };
 */
util.enterkey = function(event,func)
{
  event = event || window.event;
  if ( util.crlf(event) )
  {
    func(event);
    return util.cancel(event);
  }
  else { return true; } // don't cancel
};

/* Programatically add event listeners to all text and password fields in
 * the provided form such that func is called when enter is hit instead of
 * auto-submitting the form.
 */
util.makeEnterActive = function(frm,func)
{
  for (var i=0; i<frm.elements.length; i++)
  {
    if (frm.elements[i].type == "text")
    {
      util.addListener(frm.elements[i],'keypress',function(event){return util.enterkey(event,func);});
    }
  }
};

/* Programatically add event listeners to the identified textarea.
 *
 * ary - an array of three instances of the same logical entity
 *  0 - the one that is shown
 *  1 - the one that is submitted
 *  2 - the one that is temporary
 * watchFunc - the func to be executed when user activity occurs, whose first arg must be obj
 */
util.makeWatchable = function(ary,watchFunc)
{
  // onpaste is only supported by some browsers, so the 7s delayed onclick is a failsafe 
  // I don't remember why the onpaste needs the 0.1s delay, I assume the data doesn't 
  // arrive in time on some browsers.
  util.addListener(ary[0],'keyup',function(){watchFunc(ary);});
  util.addListener(ary[0],'paste',function(){setTimeout(function(){watchFunc(ary);},100);});
  util.addListener(ary[0],'click',function(){setTimeout(function(){watchFunc(ary);},7000);});
};

/////////////////////////////////////////
// combo box heleprs

/* Add text as an option to combo, and mark it selected if (val==target).
 * Also if selected set .found=true on the found object.
 */
util.addOption = function(combo, found, val, target, text)
{
  if (found.found == null)
  { found.found = false; }
  
  var option = document.createElement('option'); 
  option.textContent = text;
  option.value = val;
  combo.appendChild(option);
  
  if (val == target)
  {
    found.found = true;
    option.selected = 'selected';
  }
};

/////////////////////////////////////////
// DOM manipulation for <a href>

// NOTE: and important difference between span.textContent and document.createTextNode
// is that textContent will display &nbsp; as those characters while createTextNode will
// interpret them, so you probably don't want to use createTextNode on dynamic inputs.

/* Append [span,link,span] to host, so if host is an empty <p> you will get:
 * <p><span>prefix</span><a href="href" target="target">content</a><span>postfix</span></p>
 */
util.appendLinkText = function( host, target, href, prefix, content, postfix )
{
  var span;
  
  if (prefix != null)
  {
    span = document.createElement('span');
    span.textContent = prefix;
    host.appendChild(span);
  }

  var link = document.createElement('a');
  link.href = href;
  if (target != null) { link.target = target; }
  link.textContent = content;
  host.appendChild(link);
  
  if (postfix != null)
  {
    span = document.createElement('span');
    span.textContent = postfix;
    host.appendChild(span);
  }
};

/* Append [span,link,span,link,span] to host, so if host is an empty <p> you will get:
 * <p><span>prefix</span><a href="href1" target="target1">content1</a><span>middle</span><a href="href2" target="target2">content2</a><span>postfix</span></p>
 */
util.appendLinkText2 = function( host, target1, href1, target2, href2, 
                                  prefix, content1, middle, content2, postfix )
{
  var span;
  
  if (prefix != null)
  {
    span = document.createElement('span');
    span.textContent = prefix;
    host.appendChild(span);
  }

  var link = document.createElement('a');
  link.href = href1;
  if (target1 != null) { link.target = target1; }
  link.textContent = content1;
  host.appendChild(link);
  
  if (middle != null)
  {
    span = document.createElement('span');
    span.textContent = middle;
    host.appendChild(span);
  }

  link = document.createElement('a');
  link.href = href2;
  if (target2 != null) { link.target = target2; }
  link.textContent = content2;
  host.appendChild(link);
  
  if (postfix != null)
  {
    span = document.createElement('span');
    span.textContent = postfix;
    host.appendChild(span);
  }
};

/* If href isn't null or empty then create and return a target _blank link, 
 * otherwise create and return a span with the provided text.
 */
util.createLinkableText = function(href, text)
{
  if (href != null && href != '')
  {
    var link = document.createElement('a');
    link.target = '_blank';
    link.href = href;
    link.textContent = text;
    return link;  
  }
  else
  {
    var span = document.createElement('span');
    span.textContent = text;
    return span;  
  }
};

/////////////////////////////////////////
// DOM manipulation for <span onclick>

/* Append [span,span-onclick,span] to host, so if host is an empty <p> you will get:
 * <p><span>prefix</span><span onclick="onclickfunc()">content</span><span>postfix</span></p>
 */
util.appendOnClickText = function( host, onclickfunc, prefix, content, postfix )
{
  var span;
  
  if (prefix != null)
  {
    span = document.createElement('span');
    span.textContent = prefix;
    host.appendChild(span);
  }

  span = document.createElement('span');
  span.textContent = content;
  span.className = 'jsLink';
  span.onclick = onclickfunc;
  host.appendChild(span);
  
  if (postfix != null)
  {
    span = document.createElement('span');
    span.textContent = postfix;
    host.appendChild(span);
  }
};

/////////////////////////////////////////
// text validation

/* If criteria aren't met, display err.show and return true.
 * elm  -- the element to be checked.
 * name -- the friendly name to be used in err.show messages.
 * len  -- the maximum length of the text in elm.
 * req  -- if true, the trimed text in elm must be more than zero length.
 * nofocus -- optional. if true, focus isn't put back on the element
 */
util.isBadTxt = function( elm, name, len, req, nofocus )
{
  if (elm.value.length > len) 
  {
    err.show("Sorry, " + name + " can't be longer than " + len + " characters. Yours is " + elm.value.length + " characters.");
    elm.focus();
    return true;
  }
  if (req && util.trim(elm.value).length < 1) 
  {
    var anchor = elm.form;
    if (anchor != null) { anchor = anchor.parentNode; }
    
    err.show("Sorry, the " + name + " is required.", anchor);
    if (nofocus) { }
    else { elm.focus(); }
    return true;
  }
  return false;
};

/**
 * If input isn't exactly an integer then return zero else return the integer.
 */
util.asInt = function(val)
{
  var num = parseInt(val); 
  if (isNaN(num))
  { return 0; }
  if (num != val) 
  { return 0; }
  return num;
};

/**
 * You must not set [href, src, background, backgroundImage] without first 
 * sanitizing the url.
 * https://phpsecurity.readthedocs.io/en/latest/Cross-Site-Scripting-(XSS).html
 */
util.safeUrl = function(url)
{
  return url;
};

/////////////////////////////////////////
// basic helpers

util.wipe = function(node)
{
  node.innerHTML = ''; // EXCEPTION: util.wipe
}

util.getUrlParameter = function(name)
{
  name = name.replace(/[\[]/, '\\[').replace(/[\]]/, '\\]');
  var regex = new RegExp('[\\?&]' + name + '=([^&#]*)');
  var results = regex.exec(location.search);
  return results === null ? '' : decodeURIComponent(results[1].replace(/\+/g, ' '));
};

util.setMetaNoIndex = function()
{
  if (site.noindex == null)
  {
    site.noindex = document.createElement('meta');
    site.noindex.name = 'robots';
    site.noindex.content = 'noindex';
    document.head.appendChild(site.noindex);
  }
};

/* add the robots noindex meta when any of the provided terms are in the query string
 * terms = ['y','q','l']
 */
util.noIndexForArgs = function(terms)
{
  if (terms != null)
  {
    for (var i=0; i<terms.length; i++)
    {
      var found = util.getUrlParameter(terms[i]);
      if (found != '')
      {
        util.setMetaNoIndex();
        return;
      }
    }
  }
};

/* Extract the provided terms from the current query string if they exist
 * and append any postifx.
 * terms = ['x','q']
 * postfix = 'more=stuff&another=stuff2'
 * location.search = '?x=5&y=6'
 * returns '?x=5&more=stuff&another=stuff2'
 */
util.passQueryString = function(terms, postfix)
{
  var query = '';
  var prefix = '?';
  if (terms != null)
  {
    for (var i=0; i<terms.length; i++)
    {
      var found = util.getUrlParameter(terms[i]);
      if (found != '')
      {
        query += prefix + terms[i] + '=' + encodeURIComponent(found);
        prefix = '&';
      }
    }
  }
  if (postfix != null && postfix != '')
  {
    query += prefix + postfix;
  }
  return query;
};

/* Remove leading and trailing spaces.
 * http://lawrence.ecorp.net/inet/samples/regexp-intro.php
 *
 * /   separator
 * ^   find start of line
 * \s  followed by a single white space character
 * +   followed by one or more of the preceding
 * |   or
 * \s  a single white space character
 * +   followed by one or more of the preceding
 * $   followed by the end of line
 * /   separator
 * g   don't stop at the first match, do them all
 * ''  replace all matches with the empty string
 */
util.trim = function(str)
{
  return str.replace(/^\s+|\s+$/g, '');
};

util.round = function(num, decimals)
{
  var factor = Math.pow(10,decimals);
  return Math.round(num*factor)/factor;
};

/* true if all characters in val are 0..9 and there is at leas one character
 */
util.isDigits = function(val)
{
  /* /     delimiter
   * ^     start of line
   * [0-9] match characters 0..9
   * +     one or more times
   * $     end of line
   * /     delimiter
   */
  var matches = val.match(/^[0-9]+$/);
  return (matches != null);
};

/* Test if the click is a right-click. When we have disabled the default right-click
 * popup, our regular events will fire on right-clicks also, so they have to be
 * filtered out. You don't need this when you haven't disabled the default right-click.
 */
util.isRightClick = function(event)
{
  var rightClick = false;
  if      ( event.which  ) { rightClick = (event.which  == 3); }
  else if ( event.button ) { rightClick = (event.button == 2); }
  return rightClick;
};

// https://stackoverflow.com/questions/1144783/how-to-replace-all-occurrences-of-a-string-in-javascript
// Regular expressions contain special characters so it's dangerous to blindly pass an argument without pre-processing it 
// to escape those characters. See MDN JavaScript Guide on Regular Expressions, where they present this helper
// which has changed several times, so make sure to check the MDN site for potential updates.
// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Regular_Expressions
// Feb 2021 - string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
util.escapeRegExp = function(string)
{
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

util.replaceAll = function(message, find, replace)
{
  if (typeof message.replaceAll === "function") {
    return message.replaceAll(find, replace);
  } else {
    return message.replace(new RegExp(util.escapeRegExp(find), 'g'), replace);
  }
};

/////////////////////////////////////////
// cookies and transaction token

/* Set the cookie's value. This looks like you're blowing away the document.cookie
 * value but really it's just adding to it (or replacing an existing entry).
 * Note that in order to test this, the page has to actually be served from the specified
 * domain. Also note that the path and domain parms must be the same on the php side
 * and the javascript side.
 */
util.setCookie = function(name,value,minutes)
{
  var date = new Date();
  date.setTime(date.getTime()+(1000*60*minutes));
  document.cookie = name+"="+value+"; expires="+date.toGMTString()+"; path="+site.base+"/; domain=."+site.domain+";";
};

util.getCookie = function(name)
{
  name = name + "=";
  var cookies = document.cookie.split(';');
  for (var i=0; i<cookies.length; i++)
  {
    var cookie = cookies[i];
    while (cookie.charAt(0) == ' ')
    { cookie = cookie.substring(1); }
    
    if (cookie.indexOf(name) == 0)
    { return cookie.substring(name.length); }
  }
  return '';
};

/* Generate 1 minute nonce. Store it in the 'TransactionToken' cookie, and return it.
 * The caller should submit this with their GET/POST. Then the php can compare the form
 * value with the session value to know the request came in valid sequence.
 */
util.transactionToken = function()
{
  var rnd = Math.random();
  util.setCookie('TransactionToken',rnd,1);
  return rnd;
};

/////////////////////////////////////////
// ajax

/* POST an AJAX request using the navigate form with a TransactionToken
 * The form is optional, if absent the global navigator form will be used.
 * If present it must contain at least one element and that element must be in a div or 
 * something that is inside the form (otherwse we can't add the TransactionToken element)
 * Note: url should be relative. site.url+url will be used.
 */
util.safeAjax = function( operation, action, url, form )
{
  // use the global form if no form was provided
  if (form == null)
  { form = document.forms["navigate"]; }

  // add the tt element if necessary (only happens when form isn't the global form)
  if (form.elements['TransactionToken'] == null)
  {
    var container = form.elements[0].parentNode;
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'TransactionToken';
    container.appendChild(input);
  }
  
  var token = util.transactionToken(); // set the cookie
  form.elements['TransactionToken'].value = token; 

  // send the post
  util.ajax( operation, action, "POST", url, form.elements );
};

/* Send an ajax request. If it fails, report via err.show();
 * Note: url should be relative. site.url+url will be used.
 *
 * operation -- Friendly description of this operation for use in error messages, as in "Failed to ..."
 * action    -- Function to execute when we get a response back. Will be passed the responseText.
 * kind      -- "GET" or "POST"
 * url       -- in the case of "GET", all parameters are in the query string
 * data      -- only required for "POST", must be a form.elements object
 */
util.ajax = function( operation, action, kind, url, data )
{
  if ( typeof action != "function" )
  {
    err.show("Invalid use of util.ajax(); Requires a function to handle the result.");
    return;
  }
  if (kind != "GET" && kind != "POST")
  {
    err.show("Invalid use of util.ajax(); Requires GET or POST.");
    return;
  }
  if (url == null || url == "")
  {
    err.show("Invalid use of util.ajax(); Requires a url.");
    return;
  }

  var xhr;
  try { xhr = new XMLHttpRequest(); } // Firefox, Safari
  catch (e) {
    try { xhr = new ActiveXObject('Msxml2.XMLHTTP'); }
    catch (e2) { xhr = new ActiveXObject('Microsoft.XMLHTTP'); }
  }
  if (xhr == null)
  {
    err.show("Failed to "+operation+" becasue your browser doesn't support AJAX.");
    return;
  }

  xhr.open(kind, site.url+url, true);
  xhr.onreadystatechange = function()
  { 
    if (this.readyState == 4)
    {
      if (this.status == 200) 
      {
        action(xhr.responseText);
      }
      //else { err.show("Failed to "+operation+". Error Code: "+xhr.status); }
    }
  };
  var body = null;
  if ( kind == "POST" )
  {
    xhr.setRequestHeader("Content-type","application/x-www-form-urlencoded");
    body = "";
    var amp = "";
    for (var i=0; i<data.length; i++)
    {
      // "&name=value"
      body += amp+encodeURIComponent(data[i].name)+"="+encodeURIComponent(data[i].value);
      if (i==0) { amp = "&"; }
    }
    // this was required in old browsers, but throws errors now
    //xhr.setRequestHeader("Content-length",body.length);
    //xhr.setRequestHeader("Connection","close");
  }
  xhr.send(body);
};

/* Parse the response of an AJAX call.
 *
 * function hadler(blob) {
 *  var parsed = util.parsed(blob);
 *  if (parsed == null) { return; }
 *
 * If you need to take an action depending on the error string then you can
 * set returnError to get a non-null result in the error case.
 *
 * AJAX is the safest way to get data from PHP into JavaScript
 * https://forums.phpfreaks.com/topic/294115-json_encode-is-not-a-security-feature-or-how-to-pass-php-values-to-javascript/
 */
util.parsed = function(blob, returnError = false)
{
  var parsed;
  try
  { parsed = JSON.parse(blob); }
  catch (e)
  {
    err.show("Unable to parse: "+blob);
    return;
  }
  if ( parsed.error != null
    && parsed.error != ''
    && returnError == false )
  {
    err.show(parsed.error);
    return;
  }
  return parsed;
};

/////////////////////////////////////////
// forms

/* Add a transactionToken to the provided form and submit it.
 * Url is optional. If null the form's action isn't updated.
 * The form must contain at least one element and that element must be in a div or 
 * something that is inside the form (otherwse we can't add the TransactionToken element)
 *
 * Note: url should be relative. site.url+url will be used.
 * i.e. util.safeSubmit(document.forms['navigate'], 'cmd_dowork.php');
 */
util.safeSubmit = function(form, url)
{
  if (form.elements['TransactionToken'] == null)
  {
    var container = form.elements[0].parentNode;
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = 'TransactionToken';
    container.appendChild(input);
  }
  
  var token = util.transactionToken(); // set the cookie
  form.elements['TransactionToken'].value = token;

  if (url != null) { form.action = site.url+url; }
  form.method = 'POST';
  form.submit();
}; 

/* Every page is assumed to contain the following hidden form.
 * <form name="navigate" id="navigate" method="post"><input type="hidden" name="TransactionToken"/></form>
 * This function sets the action of that form to the provided url,
 * then sets both the the from and cookie to the same new transactiontoken,
 * then submits the form, thus the target url can validate that we intended the navigation.
 * Note: url should be relative. site.url+url will be used.
 */
util.navigateTo = function(url)
{
  var token = util.transactionToken(); // set the cookie
  var navigator = document.forms["navigate"];
  navigator.action = site.url+url;
  navigator.elements['TransactionToken'].value = token;
  navigator.submit();
};

/* helper to wipepout previous values in the navigate form
 */
util.clearNavElms = function()
{
  var container = document.getElementById('navigateElements');
  var ttelm = null;
  while (container.firstChild)
  {
    var removed = container.removeChild(container.firstChild);
    if (removed.name == 'TransactionToken')
    { ttelm = removed; }
  }  
  if (ttelm != null)
  { container.appendChild(ttelm); }
};

/* helper to add/update a value in the navigate form
 */
util.setNavElm = function(name,value)
{
  var container = document.getElementById('navigateElements');
  var navigator = document.forms["navigate"];
  if (navigator.elements[name] != null)
  { navigator.elements[name].value = value; }
  else
  {
    var input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    container.appendChild(input);
  }
};

/* helper to append now to the form
 */
util.setFormStamp = function(form)
{
  var jsnow = new Date();
  var stamp = Math.round(jsnow.getTime()/1000);
  var offset = jsnow.getTimezoneOffset();
  
  if (form == null)
  {
    util.setNavElm('stamp', stamp);
    util.setNavElm('offset', offset);  
  }  
  else
  {
    form.elements['stamp'].value = stamp;
    form.elements['offset'].value = offset;
  }  
};

//////////////////////////////////////////////////////////////////////////////////

var args = {
 'x' : util.asInt(util.getUrlParameter('x')),
 'y' : util.asInt(util.getUrlParameter('y')),
 'z' : util.asInt(util.getUrlParameter('z'))
};

//////////////////////////////////////////////////////////////////////////////////

// see note at top of framework.js
framework.initialize();

//////////////////////////////////////////////////////////////////////////////////