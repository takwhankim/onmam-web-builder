"""Design-independent, local synthetic publication state machine. No production integration."""
from dataclasses import dataclass
from datetime import datetime, timezone
import sqlite3
import json
import uuid
from typing import Iterable

AUTO_CATEGORIES = frozenset(("news", "jobs", "events"))
MANUAL_CATEGORIES = frozenset(("sale", "kohelet", "campus", "media", "shorts", "comics", "other"))
CATEGORIES = AUTO_CATEGORIES | MANUAL_CATEGORIES
DIRECT_CATEGORIES = AUTO_CATEGORIES | frozenset(("sale","kohelet","campus"))
POLICIES = frozenset(("auto_pass", "human_all"))
PUBLIC_RELEASE_ENABLED = False
MAX_TEXT = 2000

class PolicyError(ValueError):
    pass

@dataclass(frozen=True)
class Actor:
    id: str
    role: str

COLLECTOR = Actor("fixture-collector", "collector")
STAFF = Actor("fixture-editor", "staff")

def _json(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True)
def _now():
    return datetime.now(timezone.utc).isoformat()
def _actor(actor, role):
    if not isinstance(actor, Actor) or actor.role != role or not isinstance(actor.id,str) or not actor.id.startswith("fixture-"):
        raise PolicyError("검수 전용 역할만 허용")
def _reason(value):
    if not isinstance(value, str) or not value.strip() or len(value) > 400:
        raise PolicyError("변경 사유 필수(400자 이하)")
    return value.strip()
def _fixture(title, summary):
    if not isinstance(title, str) or not title.startswith("[합성]") or not title.strip()[4:].strip() or len(title)>200:
        raise PolicyError("명시적 합성 제목만 허용")
    if not isinstance(summary, str) or not summary.startswith("[합성]") or len(summary)>MAX_TEXT:
        raise PolicyError("명시적 합성 본문만 허용")
def _flags(flags: Iterable[str]):
    if isinstance(flags,str):raise PolicyError("플래그는 배열")
    try: flags=tuple(flags)
    except TypeError: raise PolicyError("플래그는 배열")
    if len(flags)>50 or any(not isinstance(f,str) or not f or len(f)>100 for f in flags):
        raise PolicyError("플래그 형식 오류")
    return tuple(sorted(set(flags)))

class PortalPolicy:
    def __init__(self, db=":memory:"):
        self.db = sqlite3.connect(db)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript("""
        CREATE TABLE IF NOT EXISTS category_policy (category TEXT PRIMARY KEY, mode TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS content (
          id TEXT PRIMARY KEY, category TEXT NOT NULL REFERENCES category_policy(category),
          title TEXT NOT NULL, summary TEXT NOT NULL, flags TEXT NOT NULL,
          inspection TEXT NOT NULL, state TEXT NOT NULL, updated TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS history (
          seq INTEGER PRIMARY KEY AUTOINCREMENT, subject TEXT NOT NULL, subject_id TEXT NOT NULL,
          action TEXT NOT NULL, actor TEXT NOT NULL, reason TEXT NOT NULL,
          before_json TEXT, after_json TEXT NOT NULL, created TEXT NOT NULL
        );
        """)
        with self.db:
            for cat in sorted(CATEGORIES):
                self.db.execute("INSERT OR IGNORE INTO category_policy VALUES (?,?)",(cat,"auto_pass" if cat in AUTO_CATEGORIES else "human_all"))
    def close(self): self.db.close()
    def _audit(self, subject, ident, action, actor, reason, before, after):
        self.db.execute("INSERT INTO history(subject,subject_id,action,actor,reason,before_json,after_json,created) VALUES(?,?,?,?,?,?,?,?)",
                        (subject,ident,action,actor.id,reason,_json(before) if before is not None else None,_json(after),_now()))
    def _row(self, ident):
        row=self.db.execute("SELECT * FROM content WHERE id=?",(ident,)).fetchone()
        if row is None:raise PolicyError("글 없음")
        obj=dict(row);obj["flags"]=json.loads(obj["flags"]);return obj
    def get(self, ident): return self._row(ident)
    def policy(self, category):
        row=self.db.execute("SELECT mode FROM category_policy WHERE category=?",(category,)).fetchone()
        if row is None:raise PolicyError("분류 없음")
        return row[0]
    def set_policy(self, actor, category, mode, reason):
        _actor(actor,"staff");reason=_reason(reason)
        if category not in CATEGORIES or mode not in POLICIES:raise PolicyError("알 수 없는 분류/정책")
        # Latest explicit instruction for sale is all human review. Do not silently broaden other unapproved categories.
        if category not in AUTO_CATEGORIES and mode!="human_all":raise PolicyError("자동 공개 미승인 분류; 사람 검수 유지")
        with self.db:
            prior=self.policy(category)
            if prior==mode:return False
            self.db.execute("UPDATE category_policy SET mode=? WHERE category=?",(mode,category))
            self._audit("policy",category,"set_policy",actor,reason,{"mode":prior},{"mode":mode})
        return True
    def ingest(self, actor, category, title, summary, inspection, flags=()):
        _actor(actor,"collector");_fixture(title,summary)
        if category not in CATEGORIES or inspection not in ("passed","flagged","failed","pending"):raise PolicyError("분류/검사 상태 오류")
        fs=_flags(flags)
        with self.db:
            mode=self.policy(category)
            is_auto=category in AUTO_CATEGORIES and mode=="auto_pass" and inspection=="passed" and not fs
            state="published" if is_auto else "pending_review"
            ident=uuid.uuid4().hex
            self.db.execute("INSERT INTO content VALUES(?,?,?,?,?,?,?,?)",(ident,category,title,summary,_json(fs),inspection,state,_now()))
            rec=self._row(ident)
            self._audit("content",ident,"auto_publish" if is_auto else "queue_review",actor,"로컬 합성 검사/분류 정책",None,rec)
        return rec
    def register(self, actor, category, title, summary, decision, reason, human_reviewed=False, flags=()):
        """Staff's explicit, synthetic entry; a fixture decision is not real rights clearance."""
        _actor(actor,"staff");_fixture(title,summary);reason=_reason(reason)
        if category not in DIRECT_CATEGORIES or decision not in ("draft","pending_review","published"):
            raise PolicyError("직원 직접 등록 범위/상태 오류")
        if type(human_reviewed) is not bool or (decision=="published" and not human_reviewed):
            raise PolicyError("직원 직접 공개는 명시적인 사람 확인 필요")
        fs=_flags(flags)
        with self.db:
            ident=uuid.uuid4().hex
            self.db.execute("INSERT INTO content VALUES(?,?,?,?,?,?,?,?)",
                            (ident,category,title,summary,_json(fs),"manual_reviewed" if decision=="published" else "pending",decision,_now()))
            rec=self._row(ident)
            action={"draft":"staff_register_draft","pending_review":"staff_register_review","published":"staff_direct_publish"}[decision]
            self._audit("content",ident,action,actor,reason,None,rec)
        return rec
    def _change(self, actor, ident, action, reason, title=None, summary=None):
        _actor(actor,"staff");reason=_reason(reason)
        with self.db:
            before=self._row(ident)
            if before["state"]=="deleted":raise PolicyError("삭제된 글은 수정·재공개하지 않음")
            after=dict(before)
            if action=="edit":
                _fixture(title,summary);after["title"]=title;after["summary"]=summary
                # Existing state (including hidden/rejected/pending) remains. Editing never implicitly publishes.
            elif action=="submit_review":
                if before["state"]!="draft":raise PolicyError("작성 중 글만 검수 대기로 제출 가능")
                after["state"]="pending_review"
            elif action=="approve":
                if before["state"] not in ("pending_review","hidden"):raise PolicyError("검수대기/숨김만 수동 공개 가능")
                after["state"]="published"
            elif action=="reject":
                if before["state"]!="pending_review":raise PolicyError("검수대기 글만 반려 가능")
                after["state"]="rejected"
            elif action=="hide":
                if before["state"]!="published":raise PolicyError("게시글만 숨길 수 있음")
                after["state"]="hidden"
            elif action=="delete":
                after["state"]="deleted"
            else:raise PolicyError("알 수 없는 작업")
            after["updated"]=_now()
            self.db.execute("UPDATE content SET title=?,summary=?,state=?,updated=? WHERE id=?",
                            (after["title"],after["summary"],after["state"],after["updated"],ident))
            self._audit("content",ident,action,actor,reason,before,after)
        return after
    def edit(self, actor, ident, title, summary, reason):return self._change(actor,ident,"edit",reason,title,summary)
    def submit_review(self, actor, ident, reason):return self._change(actor,ident,"submit_review",reason)
    def approve(self, actor, ident, reason):return self._change(actor,ident,"approve",reason)
    def reject(self, actor, ident, reason):return self._change(actor,ident,"reject",reason)
    def hide(self, actor, ident, reason):return self._change(actor,ident,"hide",reason)
    def delete(self, actor, ident, reason):return self._change(actor,ident,"delete",reason)
    def review_queue(self, actor):
        _actor(actor,"staff")
        return [self._row(r[0]) for r in self.db.execute("SELECT id FROM content WHERE state='pending_review' ORDER BY rowid")]
    def synthetic_feed(self):
        # Not a public API. All records synthetic and state only a mock.
        return [self._row(r[0]) for r in self.db.execute("SELECT id FROM content WHERE state='published' ORDER BY rowid")]
    def history(self, actor, subject=None, ident=None):
        _actor(actor,"staff")
        sql="SELECT * FROM history";filters=[];args=[]
        if subject:filters.append("subject=?");args.append(subject)
        if ident:filters.append("subject_id=?");args.append(ident)
        if filters:sql+=" WHERE "+" AND ".join(filters)
        rows=[]
        for row in self.db.execute(sql+" ORDER BY seq",args):
            r=dict(row);r["before"]=json.loads(r.pop("before_json")) if r["before_json"] else None
            # Initial entries contain null before; remove raw column consistently.
            r.pop("before_json",None);r["after"]=json.loads(r.pop("after_json"));rows.append(r)
        return rows
