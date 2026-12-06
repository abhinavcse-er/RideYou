import React,{useState} from 'react';
import {SafeAreaView,View,Text,StyleSheet,StatusBar,ActivityIndicator,BackHandler,Platform,Linking} from 'react-native';
import {WebView} from 'react-native-webview';

const SITE='https://abhinavcse-er.github.io/RideYou/';
export default function App(){
 const [loading,setLoading]=useState(true);
 const [failed,setFailed]=useState(false);
 const [canGoBack,setCanGoBack]=useState(false);
 const web=React.useRef(null);
 React.useEffect(()=>{
  if(Platform.OS!=='android')return;
  const sub=BackHandler.addEventListener('hardwareBackPress',()=>{
   if(canGoBack){web.current?.goBack();return true;}
   return false;
  });
  return()=>sub.remove();
 },[canGoBack]);
 return <SafeAreaView style={s.safe}>
  <StatusBar barStyle="light-content" backgroundColor="#073d2b"/>
  <View style={s.top}><Text style={s.brand}>Ride<Text style={s.gold}>You</Text></Text><Text style={s.tag}>SAFE · SIMPLE · RELIABLE</Text></View>
  {failed?<View style={s.error}><Text style={s.errorTitle}>RideYou अभी नहीं खुल पाया</Text><Text style={s.errorBody}>Internet connection जाँचें और फिर कोशिश करें।</Text><Text onPress={()=>{setFailed(false);setLoading(true);web.current?.reload();}} style={s.retry}>फिर कोशिश करें</Text></View>:<WebView
   ref={web}
   source={{uri:SITE}}
   onLoadStart={()=>setLoading(true)}
   onLoadEnd={()=>setLoading(false)}
   onError={()=>{setLoading(false);setFailed(true);}}
   onHttpError={e=>{if(e.nativeEvent.statusCode>=500){setLoading(false);setFailed(true);}}}
   onNavigationStateChange={s=>setCanGoBack(s.canGoBack)}
   onMessage={event=>{
    try{
     const message=JSON.parse(event.nativeEvent.data||'{}');
     if(message.type==='RIDEYOU_OPEN_DRIVER_LOGIN_IN_BROWSER'){
      Linking.openURL(SITE+'?workspace=driver').catch(()=>setFailed(true));
     }
    }catch{}
   }}
   javaScriptEnabled
   domStorageEnabled
   sharedCookiesEnabled
   thirdPartyCookiesEnabled
   setSupportMultipleWindows={false}
   allowsBackForwardNavigationGestures
   originWhitelist={['https://*','http://*']}
   onShouldStartLoadWithRequest={request=>{
    if(request.url.startsWith(SITE)||request.url.startsWith('https://abhinavcse-er.github.io/'))return true;
    if(request.url.startsWith('https://')||request.url.startsWith('mailto:')||request.url.startsWith('tel:')){Linking.openURL(request.url).catch(()=>{});return false;}
    return false;
   }}
   style={s.web}
  />}
  {loading&&!failed&&<View pointerEvents="none" style={s.loading}><ActivityIndicator size="large" color="#d9b34c"/><Text style={s.loadingText}>RideYou तैयार हो रहा है…</Text></View>}
 </SafeAreaView>;
}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:'#fbfaf4'},top:{height:48,backgroundColor:'#073d2b',alignItems:'center',justifyContent:'center',flexDirection:'row',gap:10},brand:{fontSize:21,fontWeight:'900',color:'#fff'},gold:{color:'#edc75b'},tag:{fontSize:8,fontWeight:'800',letterSpacing:1,color:'#d9e6d9'},web:{flex:1,backgroundColor:'#fbfaf4'},loading:{...StyleSheet.absoluteFillObject,top:48,bottom:0,alignItems:'center',justifyContent:'center',backgroundColor:'#fbfaf4'},loadingText:{marginTop:12,color:'#075b38',fontWeight:'800'},error:{flex:1,alignItems:'center',justifyContent:'center',padding:28},errorTitle:{fontSize:21,fontWeight:'900',color:'#075b38'},errorBody:{fontSize:14,color:'#58675e',textAlign:'center',marginTop:10},retry:{marginTop:22,padding:14,backgroundColor:'#075b38',color:'#fff',overflow:'hidden',borderRadius:10,fontWeight:'800'}});
