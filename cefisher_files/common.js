//////////////////////////////////////////////////////

/**
 * The width of each cell in the autosizer and the div element to
 * be resized.
 */
util.autosizephone = 0;
util.autosize = 0;
util.autoshell = null;
util.autocallback = null;
util.autocols = 0;

//////////////////////////////////////////////////////

/* Return a copy of the given date. If days is provided, add/subtract
 * that number of days from the copy before returning it.
 */
util.newDate = function(date,days)
{
  // date.getTime() = number of milliseconds since midnight Jan 1, 1970
  // new Date(ms)   = number of milliseconds since midnight Jan 1, 1970
  // date.getDate() = the day of the month (from 1-31)
  // date.setDate() = sets the day of the month (-1,32,etc correctly changes the month)

  var copy = new Date( date.getTime() );
  if ( days != null )
  { copy.setDate( copy.getDate() + days ); }
  return copy;
};

/* Return a copy of the given date normalize to noon, localtime.
 * If no date is provided use now.
 */
util.normalDate = function(date)
{
  if ( date == null )
  { date = new Date(); }
  else
  { date = util.newDate(date); }

  date.setHours(12);
  date.setMinutes(0);
  date.setSeconds(0);
  date.setMilliseconds(0);
  
  return date;
};

/* Return a copy of the given date normalize to the first second of the day (i.e. midnight), localtime.
 * If no date is provided use now.
 */
util.morningDate = function(date)
{
  if ( date == null )
  { date = new Date(); }
  else
  { date = util.newDate(date); }

  date.setHours(0);
  date.setMinutes(0);
  date.setSeconds(0);
  date.setMilliseconds(0);
  
  return date;
};

/* Check if two dates are equal.
 */
util.sameDay = function(date1,date2)
{
  if ( util.stamp(date1) == util.stamp(date2) )
  { return true; }
  return false;
};

//////////////////////////////////////////////////////////////////////////////////
// positions and dimensions

/**
 * Returns an array [w,h] that is the pixel width and height of the visible space
 * in the browser window.
 */
util.getWinDim = function()
{
  var ary = [0,0];

  if (window.innerWidth) { ary[0] = window.innerWidth; }
  else { ary[0] = document.body.clientWidth; }
  
  if (window.innerHeight) { ary[1] = window.innerHeight; }
  else { ary[1] = document.body.clientHeight; }
  
  return ary;
};

/**
 * Returns {x,y} that is the pixel position of the mouse pointer within
 * the display area in global co-ordinates. It requires an input event which is 
 * assumed to be valid (not null, etc). So, if you are scrolled far to the right
 * and far down and you click at the top left of the display area, you don't get
 * {0,0}, you get {bigx,bigy}. Global coords are from the original unscrolled
 * origin of the document. 
 *
 * http://www.quirksmode.org/js/events_properties.html#position
 */
util.mouse = function(event)
{
  if (event.touches)
  {
    return { 'x':event.touches[0].pageX, 'y':event.touches[0].pageY };
  }
  else
  {
    return { 'x':(event.pageX || event.clientX + document.body.scrollLeft + document.documentElement.scrollLeft)
           , 'y':(event.pageY || event.clientY + document.body.scrollTop  + document.documentElement.scrollTop) };
  }
};

/**
 * Returns an array [x,y] that is the pixel position of the [left,top] of the given
 * element within the display area in global co-ordinates. I.e. its position as it 
 * relates to global mouse coordinates.
 */
util.pos = function(elm)
{
  var ary = [0,0];
  while (elm)
  {    
    if ( elm.offsetLeft ) { ary[0] += elm.offsetLeft; }
    if ( elm.offsetTop  ) { ary[1] += elm.offsetTop;  }
    elm = elm.offsetParent;
  }
  return ary;
};

// val may be an object, get the string if one exists
util.cleanString = function(val)
{
  if ( val == null )
  {
    return null;
  }
  else if ( typeof(val) == 'object' )
  {
    if ( val.toString )
    {
      var tmp = val.toString();
      if ( tmp == "[object Object]" )
      { return null; }
      else
      { return tmp; }
    }
    else
    { return null; }
  }
  else if ( typeof(val) == 'string' )
  {
    return val;
  }
  else { return null; }
};

// return the lowercase domain from the url
util.domain = function(url)
{
  var hasproto = false;
  var pos = 0;
  url = util.cleanString(url);
  if ( url == null ) { return null; }
  url = url.toLowerCase();
 
  // remove query string
  pos = url.indexOf('?');
  if (pos >= 0)
  { url = url.substr(0,pos); }

  // remove anchor
  pos = url.indexOf('#');
  if (pos >= 0)
  { url = url.substr(0,pos); }

  // look for protocol
  pos = url.indexOf('://');
  if ( pos >= 0 )
  {
    hasproto = true;
    url = url.substr(pos+3); // remove protocol
  }

  // look for relative protocol
  pos = url.indexOf('//');
  if ( pos == 0 )
  {
    hasproto = true;
    url = url.substr(pos+2); // remove protocol
  }

  if (hasproto)
  {
    // look for user:pass
    pos = url.indexOf('@');
    if (pos >= 0)
    { url = url.substr(pos+1); } // remove user:pass

    // separate domain from path
    var domain = null;
    pos = url.indexOf('/');
    if (pos < 0)
    {
      if (url == "") { domain = null; }
      else { domain = url; }
    }
    else { domain = url.substr(0,pos); }

    if (domain != null)
    {
      // look for :port
      pos = domain.indexOf(':');
      if (pos >= 0)
      { domain = domain.substr(0,pos); } // remove :port
    }
    return domain;
  }
  else { return null; }
};

//////////////////////////////////////////////////////////////////////////////////
// general event handling

/* like cancel but not as strong so links will still fire
 */
util.stop = function(event)
{
  event = event || window.event;

  // prevent other event handlers from firing
  event.cancelBubble = true;
  if ( event.stopPropagation ) { event.stopPropagation(); }

  return false;
};

/**
 * Cancel this event, but first pass it to the bodyCloser so that any
 * open popups will close.
 */
util.dismiss = function(event)
{
  util.callBodyClosers(event);
  return util.cancel(event);
};

/**
 * Add a handler for a CTRL+Key press.
 * Indicate the key by a single uppercase character such as 'S'.
 */
util.ctrlKey = function ( key, func )
{
  util.addListener(window,'keydown',function(event){
    if ( (event.ctrlKey == true || event.metaKey == true) && event.keyCode == key.charCodeAt(0) ) {
      func();
      return util.cancel(event);
    }
  });
};

//////////////////////////////////////////////////////////////////////////////////
// general control of display of elements

util.selectedText = function(selectBox)
{
  if ( selectBox == null
    || selectBox.options == null
    || selectBox.options.length == 0
    || selectBox.selectedIndex < 0 )
  { return ''; }
  else
  { return selectBox.options[selectBox.selectedIndex].text; }
};

/**
 * You should pass in the id of the element. We will set its display to none, 
 * thus hiding or closing it.
 */
util.close = function(obj)
{
  if (obj != null)
  {
    obj = document.getElementById(obj);
    if (obj != null)
    { obj.style.display = "none"; }
  }
};

/**
 * Resize the autoshell to fit in the screen with a centered list of cells. 
 * To be called at page load and at window.onresize. Requires that you
 * pre-define autosize and autoshell.
 */
util.autosizer = function(event)
{
  if (util.autoshell == null) { return; }

  var usesize = util.autosize;
  if ( util.os() == 'phone'
    && util.autosizephone > 0 )
  { usesize = util.autosizephone; }

  var width;
  if (window.innerWidth) { width = window.innerWidth; }
  else { width = document.body.clientWidth; }

  var lastcols = util.autocols;
  util.autocols = Math.floor(width / usesize);
  var want = util.autocols * usesize
  if (want < 280) { want = 280; }
  want = want + "px";
  
  if (util.autoshell.style.width != want)
  { util.autoshell.style.width = want; }
  
  if (util.autocols != lastcols && util.autocallback != null)
  { util.autocallback(util.autocols); }
}

//////////////////////////////////////////////////////////////////////////////////
// query widget
// (a dismissable popup)
//
// include html like this:
// <div id="query_hover"><center><div id="query_hover_holder"><div id="query_hover_text"></div></div></center></div>
//
// and js like this:
// document.getElementById('query_hover').onclick = util.hideQuery;
// document.getElementById('whatever').onclick = function() { /* populate query_hover_text then */ util.showQuery; };

util.showQuery = function()
{
  var hover = document.getElementById('query_hover');
  var holder = document.getElementById('query_hover_holder');
  holder.style.height = hover.clientHeight+'px';
  hover.style.visibility = 'visible';
};

util.hideQuery = function()
{
  var hover = document.getElementById('query_hover');
  hover.style.visibility = 'hidden';
};

//////////////////////////////////////////////////////////////////////////////////
// misc

/**
 * Determine browser.
 */
util.browser = function()
{
  var agent = window.navigator.userAgent.toLowerCase();
  
  if ( agent.indexOf("firefox") >= 0 && agent.indexOf("opera") < 0 )
  { return "firefox"; }
  else if ( agent.indexOf("chrome") >= 0 )
  { return "chrome"; }
  else if ( agent.indexOf("apple") >= 0 )
  { return "safari"; }
  else if ( agent.indexOf("msie") >= 0 && agent.indexOf("opera") < 0 )
  { return "ie10-"; }
  else if ( agent.indexOf(".net") >= 0 )
  { return "ie11+"; }
  else
  { return "unknownBrowser"; }
};

/**
 * Determine os.
 */
util.os = function()
{
  var platform = window.navigator.platform.toLowerCase();
  
  if ( platform.indexOf("win") >= 0 )
  { return "windows"; }
  else if ( platform.indexOf("mac") >= 0 )
  { return "mac"; }
  else if ( platform.indexOf("linux") >= 0 )
  { 
    var agent = window.navigator.userAgent.toLowerCase();
    if ( agent.indexOf("android") >= 0 )
    { return "phone"; }
    else
    { return "linux"; }
  }
  else if ( platform.indexOf("ipad") >= 0 )
  { return "tablet"; }
  else if ( platform.indexOf("iphone") >= 0 )
  { return "phone"; }
  else
  { return "unknownOs"; }
};

/**
 * Determine behaviour. TODO - in the long run my code should check
 * if the browser/os supports touch events so that this will work
 * on touch-screen PCs too.
 */
util.touchSensitive = function()
{
  if ( util.os() == "tablet"
    || util.os() == "phone" )
  { return true; }
  else
  { return false; }  
};

/**
 * Return unix timestamp
 */
util.stamp = function(stamp)
{
  if ( stamp == null )
  { stamp = new Date(); }
  return Math.round(stamp.getTime() / 1000);
};

/**
 * Return date from unix timestamp
 */
util.fromStamp = function(stamp)
{
  return new Date(stamp*1000);
};

/**
 * From a row object that contains a url split into two fragments
 * frag1, frag2, and the full with width, height of the image that url
 * represents and a bounds array [width,height], return the full
 * url joined with the integer that is the larger of width,height
 * such that the image fits in the bounds, with a min size of 200px
 */
util.computeUrl = function(bounds,row)
{
  var minsize = 400;
  var size = 0;
  var width = 1400;
  var height = 1400;
  if (width > bounds[0])
  {
    height = bounds[0] / width * height;
    width = bounds[0];
  }
  if (height > bounds[1])
  {
    width = bounds[1] / height * width;
    height = bounds[1];
  }
  width = Math.round(width);
  height = Math.round(height);
  if (width >= height)
  {
    if (width < minsize)
    {
      height = Math.round((height/width)*minsize);
      width = minsize;      
    }
    size = width;
  }
  else
  {
    if (height < minsize)
    {
      width = Math.round((width/height)*minsize);
      height = minsize;      
    }
    size = height;
  }  
  return [width,height,row.poster+'=s'+size];
};

//////////////////////////////////////////////////////////////////////////////////
// feature specific (js impl of php)

/**
 * Determine string access based on bitmask.
 */
util.GetSimpleAccess = function(row)
{
  if ( row.access == 0 ) // 0th=0 and no other bits set -> private
  { return 'private'; }
  else if ( (row.access & 1) != 0 ) // 0th=1, -> public
  { return 'public'; }
  else
  { return 'protected'; } // 1th or other bit set -> protected
};

//////////////////////////////////////////////////////////////////////////////////
// common DOM widgets

/**
 * Convert a comma seperated labels list into an html displayable list of links.
 *
 * node        - the node to which the new span of links will be appended
 * urlFragment - the path to the page that labels link to, such as 'blog/show.php' or 'links/'
 * labels      - comma separated list to be converted to links
 * prefix      - prefix like ' -- ' to be printed before first label
 */
util.AppendLabelLinks = function(node, urlFragment, labels, prefix)
{
  if (labels == "") { return; }
  var labels = labels.split(', ');
  for (var i=0; i<labels.length; i++)
  {
    if (i == 0)
    { node.appendChild(document.createTextNode(prefix)); }
    else
    { node.appendChild(document.createTextNode(' ')); }

    var link = document.createElement('a');
    link.href = site.url + urlFragment + '?l=' + encodeURIComponent(labels[i]);
    link.textContent = labels[i];
    node.appendChild(link);
  }
};

util.AppendAccessIcon = function(node, access)
{
  var img = document.createElement('img');
  img.src = site.commonFiles + 'img/ghost.gif';
  img.className = access
  img.alt = 'permissions';
  img.title = access;
  node.appendChild(img);
};

util.AppendClassDiv = function(node, className)
{
  var div = document.createElement('div');
  div.className = className;
  node.appendChild(div);  
};

//////////////////////////////////////////////////////////////////////////////////