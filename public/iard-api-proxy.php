<?php
declare(strict_types=1);
// Fixed upstream; only Academy API and upload paths are allowed.
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = $_SERVER['REQUEST_URI'] ?? '';
$path = parse_url($uri, PHP_URL_PATH);
$decoded = rawurldecode((string)$path);
if (!is_string($path) || !preg_match('~^/(api|uploads)(/|$)~', $decoded) || preg_match('~(?:^|/)\.\.?(/|$)|[\\\\\x00-\x1f]~', $decoded) || !in_array($method, ['GET','HEAD','POST','PUT','PATCH','DELETE','OPTIONS'], true)) { http_response_code(404); exit; }
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ['https://academy-iard.com','https://www.academy-iard.com'], true)) { http_response_code(403); exit; }
if (!in_array($method, ['GET','HEAD','OPTIONS'], true) && $origin === '') { http_response_code(403); exit; }
$headers = [];
foreach (['HTTP_ACCEPT'=>'Accept','CONTENT_TYPE'=>'Content-Type','HTTP_RANGE'=>'Range','HTTP_IF_NONE_MATCH'=>'If-None-Match','HTTP_IF_MODIFIED_SINCE'=>'If-Modified-Since','HTTP_ORIGIN'=>'Origin'] as $key=>$name) {
 if (isset($_SERVER[$key]) && !preg_match('/[\r\n]/', $_SERVER[$key])) $headers[]=$name.': '.$_SERVER[$key];
}
if (isset($_COOKIE['iard_admin']) && preg_match('/^[A-Za-z0-9._-]+$/',$_COOKIE['iard_admin'])) $headers[]='Cookie: iard_admin='.$_COOKIE['iard_admin'];
$c = curl_init('https://iard.prootech-cloud.com'.$uri);
curl_setopt_array($c,[CURLOPT_CUSTOMREQUEST=>$method,CURLOPT_FOLLOWLOCATION=>false,CURLOPT_CONNECTTIMEOUT=>10,CURLOPT_TIMEOUT=>90,CURLOPT_RETURNTRANSFER=>true,CURLOPT_SSL_VERIFYPEER=>true,CURLOPT_SSL_VERIFYHOST=>2,CURLOPT_NOBODY=>$method==='HEAD']);
if (!in_array($method,['GET','HEAD','OPTIONS'],true)) {
 if ((int)($_SERVER['CONTENT_LENGTH']??0)>50*1024*1024) { http_response_code(413); exit; }
 $body=file_get_contents('php://input');
 // PHP may parse multipart POSTs before the script executes; reconstruct flat fields.
 if (stripos($_SERVER['CONTENT_TYPE']??'','multipart/form-data')===0 && $body==='' && $method==='POST') {
  $fields=$_POST;
  foreach ($_FILES as $k=>$f) {
   if (is_array($f['error']) || $f['error']!==UPLOAD_ERR_OK) { if($f['error']===UPLOAD_ERR_NO_FILE) continue; http_response_code(400); exit; }
   $fields[$k]=new CURLFile($f['tmp_name'],$f['type']?:'application/octet-stream',$f['name']);
  }
  $headers=array_values(array_filter($headers,fn($h)=>stripos($h,'Content-Type:')!==0));
  $body=$fields;
 }
 curl_setopt($c,CURLOPT_POSTFIELDS,$body);
}
curl_setopt($c,CURLOPT_HTTPHEADER,$headers);
curl_setopt($c,CURLOPT_HEADERFUNCTION,static function($ch,$line) {
 $parts=explode(':',$line,2);
 if(count($parts)===2) {
  $key=strtolower(trim($parts[0])); $value=trim($parts[1]);
  if(in_array($key,['content-type','content-disposition','content-range','accept-ranges','etag','last-modified'],true)) header(trim($parts[0]).': '.$value);
  if($key==='set-cookie' && str_starts_with($value,'iard_admin=')) header('Set-Cookie: '.preg_replace('/;\s*SameSite=None/i','; SameSite=Lax',$value),false);
 }
 return strlen($line);
});
$response=curl_exec($c); $status=(int)curl_getinfo($c,CURLINFO_RESPONSE_CODE); curl_close($c);
header('Cache-Control: no-store');
if($response===false || $status===0) { http_response_code(502); header('Content-Type: application/json'); echo '{"message":"Academy service unavailable"}'; exit; }
http_response_code($status); if($method!=='HEAD') echo $response;