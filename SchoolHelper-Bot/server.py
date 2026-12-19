import os, time, hmac, hashlib, json, sqlite3
from urllib.parse import parse_qsl
from pathlib import Path
from fastapi import FastAPI, HTTPException, Request
from fastapi.staticfiles import StaticFiles
TOKEN=os.environ['BOT_TOKEN']
DB=os.getenv('DB_PATH','schoolhelper.db')
app=FastAPI()
def connect():
    c=sqlite3.connect(DB)
    c.execute('CREATE TABLE IF NOT EXISTS profiles (uid INTEGER PRIMARY KEY, state TEXT NOT NULL)')
    return c
def identity(raw):
    try:
        fields=dict(parse_qsl(raw,strict_parsing=True)); signature=fields.pop('hash')
        message='\n'.join(f'{k}={v}' for k,v in sorted(fields.items()))
        key=hmac.digest(b'WebAppData',TOKEN.encode(),'sha256')
        if not hmac.compare_digest(signature,hmac.new(key,message.encode(),hashlib.sha256).hexdigest()): raise ValueError()
        age=time.time()-int(fields['auth_date'])
        if not -60<=age<=86400: raise ValueError()
        return int(json.loads(fields['user'])['id'])
    except (ValueError,KeyError,TypeError): raise HTTPException(401,'Invalid Telegram authorization')
@app.get('/api/state')
def get_state(request:Request):
    uid=identity(request.headers.get('X-Telegram-Init-Data',''))
    with connect() as c:
        row=c.execute('SELECT state FROM profiles WHERE uid=?',(uid,)).fetchone()
    return {'state':json.loads(row[0]) if row else None}
@app.put('/api/state')
async def put_state(request:Request):
    uid=identity(request.headers.get('X-Telegram-Init-Data',''))
    raw=await request.body()
    if len(raw)>1000000: raise HTTPException(413)
    try: state=json.loads(raw)
    except ValueError: raise HTTPException(400)
    if not isinstance(state,dict) or not isinstance(state.get('week'),list) or not isinstance(state.get('tasks'),list): raise HTTPException(400)
    with connect() as c:
        c.execute('INSERT INTO profiles VALUES (?,?) ON CONFLICT(uid) DO UPDATE SET state=excluded.state',(uid,json.dumps(state,ensure_ascii=False)))
    return {'ok':True}
app.mount('/',StaticFiles(directory=Path(__file__).parent/'web',html=True),name='web')
