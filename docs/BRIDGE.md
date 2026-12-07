# ManjarOS — قرارداد Native Bridge

این سند قرارداد دقیق بین لایه UI (JavaScript داخل WebView) و هسته بومی اندروید (`NativeBridge.java`) است.

## ارتباط

```js
Native.call(method, argsObj)      -> Promise<resultObj>   // همه متدها Promise برمی‌گردانند
Native.stream(method, argsObj, cb)-> Promise<resultObj>   // عملیات طولانی با رخدادهای پیشرفت
Native.on(event, cb)              -> unsubscribe()         // گوش‌دادن به رخدادهای Java→JS
```

رخدادها: `fps {fps, frameMs}` ، `battery {…}` ، `thermal {…}` ، `stream {__tag, …}` ،
`permResult {kind, granted}` ، `actionResult {kind, …}`.

خطا: `Promise.reject` یا `{ok:false, message}`.

## متدها

### هسته
| متد | ورودی | خروجی |
|---|---|---|
| `ping` | — | `{ok,name,version,mock}` |
| `getDeviceInfo` | — | `{manufacturer,brand,model,device,board,hardware,soc,abi,androidVersion,apiLevel,securityPatch,kernel,buildTags,fingerprint,screen{width,height,densityDpi,refreshRate},gpu{renderer,vendor},locale,uptimeMs}` |
| `getMemory` | — | `{totalBytes,availBytes,usedPct,low,cachedBytes,swapTotalBytes,swapFreeBytes}` |
| `getStorage` | — | `{internal{totalBytes,freeBytes,usedPct},volumes[{label,totalBytes,freeBytes}]}` |
| `getCpu` | — | `{count,totalPct,cores[],freqsMhz[],minMhz,maxMhz,governor}` |
| `getBattery` | — | `{levelPct,charging,plugged,statusText,healthText,tempC,voltageV,currentMA,chargeCounterMAh,cycleCount,technology}` |
| `getThermal` | — | `{statusKey(none|light|moderate|severe|critical),statusText,batteryTempC,zones[{type,tempC}]}` |
| `getDisplayModes` | — | `{currentRate,modes[{id,width,height,rate,isDefault}]}` |
| `setRefreshRate` | `{rate}` | `{ok,rate}` |
| `setAnimationScale` | `{scale:0..2}` | `{ok,scale,via}` — نیاز به Shizuku/Root |

### برنامه‌ها
| متد | ورودی | خروجی |
|---|---|---|
| `listApps` | `{type(user|system|all),search,offset,limit,sort(size|name)}` | `{total,offset,hasMore,apps[{pkg,label,versionName,versionCode,isSystem,isGame,enabled,installTime,updateTime,sizeBytes,cacheBytes,iconDataUrl?}]}` |
| `getAppUsage` | `{days}` | `{ok,days,items[{pkg,label,totalMs,lastUsedTime,avgPerDayMs}]}` — نیاز به دسترسی Usage |
| `getRunningApps` | — | `{apps[{pkg,label,importance,importanceText}]}` |
| `runApp` | `{pkg}` | `{ok}` |
| `openAppInfo` | `{pkg}` | `{ok}` |
| `uninstallApp` | `{pkg,useShizuku}` | `{ok,via}` |
| `forceStop` | `{pkg}` | `{ok,via}` — Shizuku/Root |
| `killBackground` | `{pkgs[]}` | `{killed,failed}` |
| `disableApp` / `enableApp` | `{pkg}` | `{ok,via}` — Shizuku/Root |
| `debloatList` | — | `{items[{pkg,label,desc,risk(low|mid|high),group}]}` |
| `performBoost` | — | `{before{availBytes,usedPct},after{…},freedBytes,killed,notes[]}` |
| `getGamingApps` | — | `{games[{pkg,label,iconDataUrl,playedMs}]}` |
| `setGamingMode` | `{on,options{killBg,dnd,brightnessBoost,keepAwake}}` | `{ok,active,applied[],errors[]}` |

### پاکسازی
| متد | ورودی | خروجی |
|---|---|---|
| `scanJunk` | `{minLargeBytes}` | stream + `{categories[{key,title,items[{path,sizeBytes,groupKey}],totalBytes}],totalBytes}` |
| `deletePaths` | `{paths[]}` | `{deleted,failed,freedBytes}` |
| `clearAppCache` | `{all}` | `{freedBytes,scope(own|all)}` |
| `setAutoClean` | `{enabled,intervalMin}` | `{ok,enabled,intervalMin}` |
| `getAutoClean` | — | `{enabled,intervalMin,lastRunTime,lastFreedBytes}` |

کلیدهای دسته اسکن: `cache,apk,large,dup,empty,temp`

### شبکه
| متد | ورودی | خروجی |
|---|---|---|
| `pingTest` | `{host}` | `{ok,host,samples[],avgMs,lossPct}` |
| `dnsTest` | — | `{ok,results[{server,ms}],bestMs}` |
| `speedTest` | `{megaBytes}` | `{ok,mbps,ms}` |
| `wifiInfo` | — | `{ok,ssid,rssi,bars,linkSpeedMbps,freqMHz,ip,netType}` |

### Shizuku / Root / دسترسی‌ها
| متد | ورودی | خروجی |
|---|---|---|
| `shizukuStatus` | — | `{ok,installed,running,granted,version}` |
| `shizukuRequest` | — | `{ok,granted}` |
| `shizukuExec` | `{cmd}` | `{code,stdout,stderr}` |
| `rootStatus` / `rootExec` | `{cmd}` | `{rooted}` / `{code,stdout,stderr}` |
| `getPermissions` | — | `{permissions{manageStorage,usageAccess,notifications,overlay,writeSettings,dndAccess}}` |
| `openPermission` | `{kind}` | `{ok,kind}` — kinds: `manageStorage,usageAccess,notifications,overlay,writeSettings,dndAccess,batteryOpt,shizuku,appInfo` |
| `requestRuntimePerm` | `{kind}` | `{requested}` + رخداد `permResult` |

### متفرقه
| متد | ورودی | خروجی |
|---|---|---|
| `overlayStart` / `overlayStop` | — | `{ok,running}` — نیاز به دسترسی overlay |
| `vibrate` | `{ms}` | `{ok}` |
| `toast` | `{msg}` | `{ok}` |
| `shareText` | `{text}` | `{ok}` |
| `openUrl` | `{url}` | `{ok}` |
| `getActivityLog` | — | `{ok,items[{time,text,type}]}` |
