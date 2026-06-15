// ==========================================
// Antigravity Cute Chemical Simulator Core
// ==========================================

// 1. 화학 반응 데이터 뱅크 (반응물 2개, 생성물 2개)
const PROBLEMS_POOL = [
    { formula: "x CH₄ + y O₂ → 1 CO₂ + 2 H₂O", rx: 1, ry: 2, reactants: ["CH₄", "O₂"], products: ["CO₂", "H₂O"] },
    { formula: "x C₃H₈ + y O₂ → 3 CO₂ + 4 H₂O", rx: 1, ry: 5, reactants: ["C₃H₈", "O₂"], products: ["CO₂", "H₂O"] },
    { formula: "x HCl + y NaOH → 1 NaCl + 1 H₂O", rx: 1, ry: 1, reactants: ["HCl", "NaOH"], products: ["NaCl", "H₂O"] },
    { formula: "x C₂H₅OH + y O₂ → 2 CO₂ + 3 H₂O", rx: 1, ry: 3, reactants: ["C₂H₅OH", "O₂"], products: ["CO₂", "H₂O"] },
    { formula: "x CO₂ + y H₂O → 1 C₆H₁₂O₆ + 6 O₂", rx: 6, ry: 6, reactants: ["CO₂", "H₂O"], products: ["C₆H₁₂O₆", "O₂"] },
    { formula: "x NH₃ + y O₂ → 2 N₂ + 6 H₂O", rx: 4, ry: 3, reactants: ["NH₃", "O₂"], products: ["N₂", "H₂O"] },
    { formula: "x C₂H₄ + y O₂ → 2 CO₂ + 2 H₂O", rx: 1, ry: 3, reactants: ["C₂H₄", "O₂"], products: ["CO₂", "H₂O"] },
    { formula: "x C₂H₂ + y O₂ → 4 CO₂ + 2 H₂O", rx: 2, ry: 5, reactants: ["C₂H₂", "O₂"], products: ["CO₂", "H₂O"] }
];

// 게임 상태 변수
let selectedProblems = [];
let currentStageIdx = 0;
let score = 0;
let remainingTime = 300; // 300초
let timerInterval = null;
let isGameOver = false;
let studentId = "";
let studentName = "";
let startTime = 0;

const TOTAL_GAME_TIME = 300;

// Canvas 객체
const canvas = document.getElementById("reaction-chamber");
const ctx = canvas.getContext("2d");

// 물리 세계의 분자들 및 입자 리스트
let molecules = [];
let particles = [];
let targetStageCompleted = false;
let synthesisPhase = false; // 정답 처리 시의 융합 단계 플래그
let synthesisTimer = 0;

// 색상 테이블 (귀여운 파스텔 네온)
const MOLECULE_COLORS = {
    "CH₄": "#34d399",     // Mint Green
    "O₂": "#f472b6",      // Pink
    "CO₂": "#facc15",     // Yellow
    "H₂O": "#38bdf8",     // Cyan
    "C₃H₈": "#a78bfa",    // Violet
    "HCl": "#fb7185",     // Salmon Pink
    "NaOH": "#fb923c",    // Orange
    "NaCl": "#a7f3d0",    // Soft Green
    "C₂H₅OH": "#fbbf24",  // Amber
    "C₆H₁₂O₆": "#c084fc", // Lavender
    "NH₃": "#818cf8",     // Indigo
    "N₂": "#f472b6",
    "C₂H₄": "#fb7185",
    "C₂H₂": "#34d399"
};

// 2. 도우미 유틸리티
function shuffle(array) {
    let currentIndex = array.length, randomIndex;
    while (currentIndex !== 0) {
        randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;
        [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
    }
    return array;
}

// 로컬 스토리지 통계 관련 함수들
function saveRecord(id, name, isSuccess, remaining) {
    let records = [];
    try {
        records = JSON.parse(localStorage.getItem("chemistry_game_records")) || [];
    } catch (e) {
        records = [];
    }
    
    records.push({
        id: id,
        name: name,
        isSuccess: isSuccess,
        score: score,
        remainingTime: remaining,
        timestamp: Date.now()
    });

    localStorage.setItem("chemistry_game_records", JSON.stringify(records));
}

function updateStatsOnScreen() {
    let records = [];
    try {
        records = JSON.parse(localStorage.getItem("chemistry_game_records")) || [];
    } catch (e) {
        records = [];
    }

    const totalPlays = records.length;
    const successes = records.filter(r => r.isSuccess);

    // 성공한 사람들 중 남은 시간(remainingTime)이 가장 많은 순으로 랭킹 부여
    const sortedSuccesses = [...successes].sort((a, b) => b.remainingTime - a.remainingTime);
    
    let htmlContent = "";
    if (totalPlays === 0) {
        htmlContent = `<p style="text-align: center;">아직 탐사 기록이 없습니다. 첫 기록을 세워보세요! 🌌</p>`;
    } else {
        htmlContent += `<div style="margin-bottom: 5px;">🪐 총 탐사 횟수: <span class="stats-highlight">${totalPlays}회</span> (성공: ${successes.length}회)</div>`;
        htmlContent += `<div style="font-weight: 600; margin-top: 5px; color: var(--neon-cyan);">🏆 명예의 전당 Top 3 (시간 최대 잔여)</div>`;
        
        for (let i = 0; i < 3; i++) {
            if (sortedSuccesses[i]) {
                const item = sortedSuccesses[i];
                htmlContent += `
                    <div class="stats-record-row">
                        <span>🥇 ${i+1}위. ${item.id} ${item.name}</span>
                        <span>남은 시간: <span class="stats-highlight">${item.remainingTime}초</span></span>
                    </div>
                `;
            } else {
                htmlContent += `
                    <div class="stats-record-row" style="opacity: 0.5;">
                        <span>${i+1}위. -</span>
                        <span>-</span>
                    </div>
                `;
            }
        }
    }
    document.getElementById("stats-content").innerHTML = htmlContent;
}

// 3. 분자 클래스 설계 (눈동자가 달린 귀여운 젤리 구형)
class Molecule {
    constructor(x, y, label, type = "reactant") {
        this.label = label;
        this.type = type; // "reactant" or "product"
        this.radius = 28 + (label.length * 3); // 글자 길이에 맞춰 크기 조절
        
        // 캔버스 밖(특히 바닥 입력 칸이나 벽)으로 아예 튀어나가지 않도록 x, y 초기좌표 한계 보정
        this.x = Math.max(this.radius + 15, Math.min(canvas.width - this.radius - 15, x));
        this.y = Math.max(this.radius + 15, Math.min(canvas.height - this.radius - 15, y));
        
        this.vx = (Math.random() - 0.5) * 3;
        this.vy = (Math.random() - 0.5) * 2 - 0.5; // 약간 반중력으로 올라가는 세팅
        this.color = MOLECULE_COLORS[label] || "#38bdf8";
        this.pulseAngle = Math.random() * Math.PI; // 젤리처럼 울렁거리는 모션
        
        // 눈동자 위치 정보 (조금 귀엽게 흔들리도록 구성)
        this.eyeOffsetAngle = Math.random() * Math.PI * 2;
    }

    update() {
        if (synthesisPhase) {
            // 정답 입력 시 모든 입자가 중앙으로 빨려 들어감
            const centerX = canvas.width / 2;
            const centerY = canvas.height / 2;
            const dx = centerX - this.x;
            const dy = centerY - this.y;
            this.x += dx * 0.12;
            this.y += dy * 0.12;
            return;
        }

        // 젤리 펄스 모션
        this.pulseAngle += 0.04;

        // 반중력 살짝 적용 (위로 가벼운 상승 기류 추가)
        this.vy -= 0.015;
        // 속도 제한
        const maxSpeed = 3.5;
        const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
        if (speed > maxSpeed) {
            this.vx = (this.vx / speed) * maxSpeed;
            this.vy = (this.vy / speed) * maxSpeed;
        }

        // 위치 적용
        this.x += this.vx;
        this.y += this.vy;

        // 벽 충돌 연산 (분자가 챔버 밖으로 절대 나갈 수 없게 반경 마진을 엄격히 적용)
        const margin = this.radius;
        if (this.x - margin < 0) {
            this.x = margin;
            this.vx = Math.abs(this.vx) * 0.85;
        } else if (this.x + margin > canvas.width) {
            this.x = canvas.width - margin;
            this.vx = -Math.abs(this.vx) * 0.85;
        }

        if (this.y - margin < 0) {
            this.y = margin;
            this.vy = Math.abs(this.vy) * 0.85;
        } else if (this.y + margin > canvas.height) {
            this.y = canvas.height - margin;
            this.vy = -Math.abs(this.vy) * 0.95; // 튕김 감쇠
        }
    }

    draw() {
        ctx.save();
        
        // 젤리 울렁거림 반경 계산
        const scaleY = 1 + Math.sin(this.pulseAngle) * 0.06;
        const scaleX = 1 - Math.sin(this.pulseAngle) * 0.06;

        ctx.translate(this.x, this.y);
        ctx.scale(scaleX, scaleY);

        // 1. 본체 그리기 (빛나는 네온 젤리)
        ctx.shadowBlur = 15;
        ctx.shadowColor = this.color;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        
        // 그림자 효과 복구
        ctx.shadowBlur = 0;

        // 입체감을 위한 내부 글로우
        ctx.beginPath();
        ctx.arc(-this.radius * 0.2, -this.radius * 0.2, this.radius * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 255, 255, 0.15)";
        ctx.fill();

        // 2. 귀여운 동그란 두 눈 그리기
        const eyeRadius = 6;
        const pupilRadius = 3;
        const eyeSpacing = this.radius * 0.35;
        const eyeY = -this.radius * 0.15;

        // 눈동자 굴리기 오프셋 (분자가 움직이는 방향을 쳐다봄)
        let lookX = 0;
        let lookY = 0;
        if (!synthesisPhase) {
            const speed = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
            if (speed > 0.1) {
                lookX = (this.vx / speed) * 2;
                lookY = (this.vy / speed) * 2;
            }
        }

        // 왼쪽 눈 흰자
        ctx.beginPath();
        ctx.arc(-eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        // 왼쪽 눈동자
        ctx.beginPath();
        ctx.arc(-eyeSpacing + lookX, eyeY + lookY, pupilRadius, 0, Math.PI * 2);
        ctx.fillStyle = "#111827";
        ctx.fill();

        // 오른쪽 눈 흰자
        ctx.beginPath();
        ctx.arc(eyeSpacing, eyeY, eyeRadius, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        // 오른쪽 눈동자
        ctx.beginPath();
        ctx.arc(eyeSpacing + lookX, eyeY + lookY, pupilRadius, 0, Math.PI * 2);
        ctx.fillStyle = "#111827";
        ctx.fill();

        // 수줍은 볼터치
        ctx.beginPath();
        ctx.arc(-eyeSpacing - 3, eyeY + 7, 3, 0, Math.PI * 2);
        ctx.arc(eyeSpacing + 3, eyeY + 7, 3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255, 100, 150, 0.6)";
        ctx.fill();

        // 3. 화학 물질 라벨 그리기
        ctx.restore(); // 스케일 복귀 후 그리기 (텍스트 왜곡 방지)
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.font = `bold 16px 'Jua', sans-serif`;
        ctx.fillStyle = "#090d1a"; // 어두운 색으로 가시성 확보
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(this.label, 0, this.radius * 0.35);
        ctx.restore();
    }
}

// 4. 귀여운 정답 성공 축하 이펙트 파티클 클래스 (별/네온 조각으로 롤백)
class StarParticle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 8;
        this.vy = (Math.random() - 0.5) * 8;
        this.size = Math.random() * 8 + 4;
        this.alpha = 1;
        this.color = color;
        this.rotation = Math.random() * 360;
        this.rotSpeed = (Math.random() - 0.5) * 10;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.15; // 중력 영향으로 아래로 포물선 낙하
        this.alpha -= 0.02;
        this.rotation += this.rotSpeed;
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.rotate((this.rotation * Math.PI) / 180);
        ctx.fillStyle = this.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = this.color;
        
        ctx.fillRect(-this.size/2, -this.size/2, this.size, this.size);
        ctx.restore();
    }
}

// 5. 배경 둥둥 부유 별가루 클래스
class SpaceDust {
    constructor() {
        this.reset();
        this.y = Math.random() * canvas.height;
    }
    reset() {
        this.x = Math.random() * canvas.width;
        this.y = canvas.height + 20;
        this.speed = Math.random() * 0.8 + 0.3;
        this.size = Math.random() * 3 + 1;
        this.angle = Math.random() * Math.PI * 2;
    }
    update() {
        this.y -= this.speed;
        this.x += Math.sin(this.angle) * 0.2;
        this.angle += 0.02;
        if (this.y < -10) this.reset();
    }
    draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(167, 139, 250, 0.4)";
        ctx.fill();
    }
}

let backgroundDust = Array.from({ length: 25 }, () => new SpaceDust());

// 6. 분자 간 완전 탄성 충돌 연산 함수
function handleMoleculeCollisions() {
    for (let i = 0; i < molecules.length; i++) {
        for (let j = i + 1; j < molecules.length; j++) {
            const m1 = molecules[i];
            const m2 = molecules[j];

            const dx = m2.x - m1.x;
            const dy = m2.y - m1.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = m1.radius + m2.radius;

            if (dist < minDist) {
                const overlap = minDist - dist;
                const nx = dx / dist;
                const ny = dy / dist;

                m1.x -= nx * overlap * 0.5;
                m1.y -= ny * overlap * 0.5;
                m2.x += nx * overlap * 0.5;
                m2.y += ny * overlap * 0.5;

                const kx = m1.vx - m2.vx;
                const ky = m1.vy - m2.vy;
                const p = 2 * (nx * kx + ny * ky) / 2;

                m1.vx -= p * nx;
                m1.vy -= p * ny;
                m2.vx += p * nx;
                m2.vy += p * ny;
            }
        }
    }
}

// 7. 분자 재생성 및 로드 함수 (스테이지 진입 시)
function setupMoleculesForStage(problem) {
    molecules = [];
    const r1 = problem.reactants[0];
    const r2 = problem.reactants[1];

    for (let i = 0; i < 4; i++) {
        molecules.push(new Molecule(
            100 + Math.random() * 200,
            100 + Math.random() * 120,
            r1, "reactant"
        ));
        molecules.push(new Molecule(
            480 + Math.random() * 200,
            100 + Math.random() * 120,
            r2, "reactant"
        ));
    }
}

// 8. 융합 완료 후 생성물 분자로 치환하는 연출 함수
function transformToProducts(problem) {
    const p1 = problem.products[0];
    const p2 = problem.products[1];
    
    const centerX = canvas.width / 2;
    const centerY = canvas.height / 2;

    molecules = [];
    
    for (let i = 0; i < 4; i++) {
        const molA = new Molecule(centerX, centerY, p1, "product");
        molA.vx = (Math.random() - 0.5) * 12;
        molA.vy = (Math.random() - 0.5) * 12;
        molecules.push(molA);

        const molB = new Molecule(centerX, centerY, p2, "product");
        molB.vx = (Math.random() - 0.5) * 12;
        molB.vy = (Math.random() - 0.5) * 12;
        molecules.push(molB);
    }

    for (let i = 0; i < 60; i++) {
        const color = i % 2 === 0 ? MOLECULE_COLORS[p1] : MOLECULE_COLORS[p2];
        particles.push(new StarParticle(centerX, centerY, color));
    }
}

// 9. 메인 루프 (RequestAnimationFrame)
function gameLoop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 배경 먼지 업데이트 및 렌더
    backgroundDust.forEach(dust => {
        dust.update();
        dust.draw();
    });

    // 정답 융합 단계 렌더링 컨트롤
    if (synthesisPhase) {
        synthesisTimer++;
        if (synthesisTimer === 50) {
            transformToProducts(selectedProblems[currentStageIdx]);
        }
        
        if (synthesisTimer > 110) {
            synthesisPhase = false;
            synthesisTimer = 0;
            
            currentStageIdx++;
            if (currentStageIdx >= 7) {
                endGame(true);
                return;
            } else {
                document.getElementById("current-stage").innerText = currentStageIdx + 1;
                loadStage(currentStageIdx);
            }
        }
    }

    // 분자 물리 적용 및 그리기
    if (!synthesisPhase) {
        handleMoleculeCollisions();
    }
    molecules.forEach(mol => {
        mol.update();
        mol.draw();
    });

    // 파티클 업데이트 및 렌더
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.update();
        p.draw();
        if (p.alpha <= 0) {
            particles.splice(i, 1);
        }
    }

    requestAnimationFrame(gameLoop);
}

// 10. 게임 진행 및 흐름 제어 함수들
function loadStage(idx) {
    const problem = selectedProblems[idx];
    document.getElementById("formula-display").innerText = problem.formula;
    
    const inputX = document.getElementById("input-x");
    const inputY = document.getElementById("input-y");
    inputX.value = "";
    inputY.value = "";
    inputX.style.borderColor = "";
    inputY.style.borderColor = "";
    inputX.focus();

    setupMoleculesForStage(problem);
}

function startTimer() {
    remainingTime = TOTAL_GAME_TIME;
    document.getElementById("timer-bar").style.width = "100%";
    document.getElementById("timer-text").innerText = "300s";
    
    startTime = Date.now();

    if (timerInterval) clearInterval(timerInterval);
    timerInterval = setInterval(() => {
        remainingTime--;
        const percentage = (remainingTime / TOTAL_GAME_TIME) * 100;
        document.getElementById("timer-bar").style.width = percentage + "%";
        document.getElementById("timer-text").innerText = remainingTime + "s";

        if (remainingTime <= 30) {
            document.getElementById("timer-bar").style.background = "var(--neon-pink)";
        } else {
            document.getElementById("timer-bar").style.background = "linear-gradient(90deg, var(--neon-pink) 0%, var(--neon-yellow) 100%)";
        }

        if (remainingTime <= 0) {
            endGame(false);
        }
    }, 1000);
}

function injectCoefficients() {
    if (synthesisPhase || isGameOver) return;

    const inputX = document.getElementById("input-x");
    const inputY = document.getElementById("input-y");
    const xVal = parseInt(inputX.value);
    const yVal = parseInt(inputY.value);

    const problem = selectedProblems[currentStageIdx];

    if (xVal === problem.rx && yVal === problem.ry) {
        score += 20;
        document.getElementById("score-text").innerText = score;
        
        synthesisPhase = true;
        synthesisTimer = 0;
        
        inputX.style.borderColor = "var(--neon-green)";
        inputY.style.borderColor = "var(--neon-green)";
    } else {
        inputX.style.borderColor = "var(--neon-pink)";
        inputY.style.borderColor = "var(--neon-pink)";
        
        const wrappers = document.querySelectorAll(".input-box-wrapper");
        wrappers.forEach(w => {
            w.style.animation = "shake 0.3s ease";
            setTimeout(() => { w.style.animation = ""; }, 300);
        });
        
        setTimeout(() => {
            inputX.value = "";
            inputY.value = "";
            inputX.style.borderColor = "";
            inputY.style.borderColor = "";
            inputX.focus();
        }, 500);
    }
}

// 진동 애니메이션용 CSS 인젝트
const styleNode = document.createElement("style");
styleNode.innerHTML = `
@keyframes shake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-8px); }
    75% { transform: translateX(8px); }
}
`;
document.head.appendChild(styleNode);

// 12. 종료 및 최종 리포트 출력
function endGame(isSuccess) {
    isGameOver = true;
    clearInterval(timerInterval);

    saveRecord(studentId, studentName, isSuccess, remainingTime);

    document.getElementById("game-screen").classList.remove("active");
    const resScreen = document.getElementById("result-screen");
    resScreen.classList.add("active");

    document.getElementById("res-student-info").innerText = `${studentId} ${studentName}`;
    document.getElementById("res-score").innerText = score + "점";
    document.getElementById("res-time").innerText = isSuccess ? `${remainingTime}초 남음` : "시간 초과";
    
    const stamp = document.getElementById("stamp-mark");
    const statusText = document.getElementById("res-status");
    
    if (isSuccess) {
        stamp.innerText = "SUCCESS";
        stamp.className = "stamp";
        statusText.innerText = "🎉 미션 성공! 가장 빠른 기록에 등극했습니다.";
        statusText.style.color = "var(--neon-green)";
    } else {
        stamp.innerText = "FAILED";
        stamp.className = "stamp failed";
        statusText.innerText = "💥 미션 실패! 다음 기회를 노려보세요.";
        statusText.style.color = "var(--neon-pink)";
    }

    updateStatsOnScreen();
}

// 13. 이벤트 핸들러 바인딩
document.getElementById("btn-start").addEventListener("click", () => {
    const idInput = document.getElementById("student-id");
    const nameInput = document.getElementById("student-name");

    studentId = idInput.value.trim();
    studentName = nameInput.value.trim();

    if (!studentId || !studentName) {
        alert("학번과 이름을 모두 적어주세요! 👨‍🚀");
        return;
    }

    selectedProblems = shuffle([...PROBLEMS_POOL]).slice(0, 7);
    currentStageIdx = 0;
    score = 0;
    isGameOver = false;
    document.getElementById("score-text").innerText = "0";
    document.getElementById("current-stage").innerText = "1";
    document.getElementById("player-display").innerText = `${studentId} ${studentName}`;

    document.getElementById("start-screen").classList.remove("active");
    document.getElementById("game-screen").classList.add("active");

    loadStage(currentStageIdx);
    startTimer();
});

// 키보드 조작 처리 (Tab 이동, Enter 주입)
document.addEventListener("keydown", (e) => {
    if (isGameOver) return;
    
    if (e.key === "Enter") {
        const startActive = document.getElementById("start-screen").classList.contains("active");
        const gameActive = document.getElementById("game-screen").classList.contains("active");
        
        if (startActive) {
            document.getElementById("btn-start").click();
        } else if (gameActive) {
            injectCoefficients();
        }
    }
    
    if (e.key === "Tab") {
        const activeEl = document.activeElement;
        const inputX = document.getElementById("input-x");
        const inputY = document.getElementById("input-y");
        
        if (activeEl === inputX) {
            e.preventDefault();
            inputY.focus();
        } else if (activeEl === inputY) {
            e.preventDefault();
            inputX.focus();
        }
    }
});

document.getElementById("btn-inject").addEventListener("click", injectCoefficients);

document.getElementById("btn-restart").addEventListener("click", () => {
    document.getElementById("result-screen").classList.remove("active");
    document.getElementById("start-screen").classList.add("active");
    document.getElementById("student-id").value = "";
    document.getElementById("student-name").value = "";
    updateStatsOnScreen();
});

updateStatsOnScreen();
requestAnimationFrame(gameLoop);
