// QuizCraft Application
const app = {
    // State
    currentUser: null,
    currentQuiz: null,
    currentQuestionIndex: 0,
    userAnswers: {},
    questionCount: 0,
    timer: null,
    timeRemaining: 0,

    // Initialize
    init() {
        this.loadUser();
        this.loadTheme();
        this.updateNavigation();
        this.renderSampleQuizzes();
        this.updateStats();
    },

    // Storage helpers
    storage: {
        get(key) {
            try {
                return JSON.parse(localStorage.getItem(key)) || [];
            } catch {
                return [];
            }
        },
        set(key, value) {
            localStorage.setItem(key, JSON.stringify(value));
        },
        getOne(key, id) {
            return this.get(key).find(item => item.id === id);
        }
    },

    // Navigation
    navigate(sectionId) {
        document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
        document.getElementById(sectionId)?.classList.add('active');

        document.querySelectorAll('.nav-links a').forEach(a => a.classList.remove('active'));
        document.querySelector(`.nav-links a[onclick*="${sectionId}"]`)?.classList.add('active');

        window.scrollTo({ top: 0, behavior: 'smooth' });

        if (sectionId === 'quizzes') this.renderQuizzes();
        if (sectionId === 'dashboard') this.updateDashboard();
        if (sectionId === 'create') this.resetQuizForm();
        if (sectionId === 'leaderboard') this.renderLeaderboard();
        if (sectionId === 'home') this.updateStats();
    },

    // Theme
    toggleTheme() {
        const html = document.documentElement;
        const icon = document.getElementById('themeIcon');
        if (html.getAttribute('data-theme') === 'dark') {
            html.removeAttribute('data-theme');
            icon.className = 'fas fa-moon';
            localStorage.setItem('theme', 'light');
        } else {
            html.setAttribute('data-theme', 'dark');
            icon.className = 'fas fa-sun';
            localStorage.setItem('theme', 'dark');
        }
    },

    loadTheme() {
        const theme = localStorage.getItem('theme');
        if (theme === 'dark') {
            document.documentElement.setAttribute('data-theme', 'dark');
            document.getElementById('themeIcon').className = 'fas fa-sun';
        }
    },

    // Auth
    loadUser() {
        const user = localStorage.getItem('currentUser');
        if (user) {
            this.currentUser = JSON.parse(user);
            this.updateNavigation();
        }
    },

    updateNavigation() {
        const authButtons = document.getElementById('authButtons');
        const userMenu = document.getElementById('userMenu');

        if (this.currentUser) {
            authButtons.style.display = 'none';
            userMenu.style.display = 'flex';
        } else {
            authButtons.style.display = 'flex';
            userMenu.style.display = 'none';
        }
    },

    handleLogin(e) {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        const users = this.storage.get('users');
        const user = users.find(u => u.email === email && u.password === password);

        if (user) {
            this.currentUser = user;
            localStorage.setItem('currentUser', JSON.stringify(user));
            this.updateNavigation();
            this.showToast('Welcome back, ' + user.name + '!', 'success');
            this.navigate('dashboard');
        } else {
            this.showToast('Invalid email or password', 'error');
        }
    },

    handleRegister(e) {
        e.preventDefault();
        const name = document.getElementById('regName').value;
        const email = document.getElementById('regEmail').value;
        const password = document.getElementById('regPassword').value;
        const confirmPassword = document.getElementById('regConfirmPassword').value;

        if (password !== confirmPassword) {
            this.showToast('Passwords do not match!', 'error');
            return;
        }

        const users = this.storage.get('users');
        if (users.find(u => u.email === email)) {
            this.showToast('Email already registered!', 'error');
            return;
        }

        const newUser = {
            id: Date.now().toString(),
            name,
            email,
            password,
            createdAt: new Date().toISOString()
        };

        users.push(newUser);
        this.storage.set('users', users);

        this.currentUser = newUser;
        localStorage.setItem('currentUser', JSON.stringify(newUser));
        this.updateNavigation();
        this.showToast('Account created successfully!', 'success');
        this.navigate('dashboard');
    },

    logout() {
        this.currentUser = null;
        localStorage.removeItem('currentUser');
        this.updateNavigation();
        this.showToast('Logged out successfully', 'info');
        this.navigate('home');
    },

    togglePassword(inputId, icon) {
        const input = document.getElementById(inputId);
        if (input.type === 'password') {
            input.type = 'text';
            icon.className = 'fas fa-eye-slash toggle-password';
        } else {
            input.type = 'password';
            icon.className = 'fas fa-eye toggle-password';
        }
    },

    // Dashboard
    updateDashboard() {
        if (!this.currentUser) {
            this.navigate('login');
            return;
        }

        document.getElementById('userName').textContent = this.currentUser.name;
        document.getElementById('userEmail').textContent = this.currentUser.email;
        document.getElementById('userAvatar').textContent = this.currentUser.name.charAt(0).toUpperCase();

        const quizzes = this.storage.get('quizzes');
        const attempts = this.storage.get('attempts').filter(a => a.userId === this.currentUser.id);

        const created = quizzes.filter(q => q.creatorId === this.currentUser.id).length;
        const taken = attempts.length;
        const avgScore = taken > 0 ? Math.round(attempts.reduce((sum, a) => sum + a.percentage, 0) / taken) : 0;

        document.getElementById('dashCreated').textContent = created;
        document.getElementById('dashTaken').textContent = taken;
        document.getElementById('dashAvg').textContent = avgScore + '%';
        document.getElementById('dashStreak').textContent = Math.floor(Math.random() * 10) + 1;

        const recentActivity = document.getElementById('recentActivity');
        if (attempts.length === 0) {
            recentActivity.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-clock"></i>
                    <h3>No Recent Activity</h3>
                    <p>Start taking quizzes to see your activity here</p>
                </div>
            `;
        } else {
            recentActivity.innerHTML = attempts.slice(-5).reverse().map(a => {
                const quiz = quizzes.find(q => q.id === a.quizId);
                return `
                    <div class="activity-item">
                        <div class="activity-icon" style="background: ${a.percentage >= 70 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.1)'}; color: ${a.percentage >= 70 ? 'var(--success)' : 'var(--danger)'};">
                            <i class="fas fa-${a.percentage >= 70 ? 'check' : 'times'}"></i>
                        </div>
                        <div class="activity-details">
                            <p>${quiz ? quiz.title : 'Unknown Quiz'}</p>
                            <span>Scored ${a.score}/${a.total} (${a.percentage}%) - ${new Date(a.date).toLocaleDateString()}</span>
                        </div>
                    </div>
                `;
            }).join('');
        }
    },

    // Quiz Creation
    resetQuizForm() {
        document.getElementById('quizForm').reset();
        document.getElementById('questionsContainer').innerHTML = '';
        this.questionCount = 0;
        this.addQuestion();
    },

    addQuestion() {
        this.questionCount++;
        const container = document.getElementById('questionsContainer');
        const questionDiv = document.createElement('div');
        questionDiv.className = 'question-card';
        questionDiv.id = `question-${this.questionCount}`;
        questionDiv.innerHTML = `
            <div class="question-header">
                <h4>Question ${this.questionCount}</h4>
                <div class="question-actions">
                    <button type="button" class="btn-icon" onclick="app.removeQuestion(${this.questionCount})" title="Remove">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
            <div class="form-group">
                <input type="text" class="question-text-input" placeholder="Enter your question..." required>
            </div>
            <div class="options-grid">
                <div class="option-input">
                    <input type="radio" name="correct-${this.questionCount}" value="0" required>
                    <input type="text" class="option-text" placeholder="Option A" required>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${this.questionCount}" value="1">
                    <input type="text" class="option-text" placeholder="Option B" required>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${this.questionCount}" value="2">
                    <input type="text" class="option-text" placeholder="Option C" required>
                </div>
                <div class="option-input">
                    <input type="radio" name="correct-${this.questionCount}" value="3">
                    <input type="text" class="option-text" placeholder="Option D" required>
                </div>
            </div>
        `;
        container.appendChild(questionDiv);
    },

    removeQuestion(id) {
        const question = document.getElementById(`question-${id}`);
        if (question) {
            question.remove();
            this.questionCount--;
            const questions = document.querySelectorAll('.question-card');
            questions.forEach((q, index) => {
                q.id = `question-${index + 1}`;
                q.querySelector('h4').textContent = `Question ${index + 1}`;
                q.querySelector('.btn-icon').setAttribute('onclick', `app.removeQuestion(${index + 1})`);
                const radios = q.querySelectorAll('input[type="radio"]');
                radios.forEach(r => r.name = `correct-${index + 1}`);
            });
        }
    },

    handleCreateQuiz(e) {
        e.preventDefault();

        if (!this.currentUser) {
            this.showToast('Please login to create quizzes', 'error');
            this.navigate('login');
            return;
        }

        const title = document.getElementById('quizTitle').value;
        const description = document.getElementById('quizDescription').value;
        const category = document.getElementById('quizCategory').value;
        const difficulty = document.getElementById('quizDifficulty').value;
        const timeLimit = document.getElementById('quizTimeLimit').value;

        const questions = [];
        const questionCards = document.querySelectorAll('.question-card');

        questionCards.forEach(card => {
            const questionText = card.querySelector('.question-text-input').value;
            const options = Array.from(card.querySelectorAll('.option-text')).map(input => input.value);
            const correctIndex = parseInt(card.querySelector('input[type="radio"]:checked')?.value || 0);

            questions.push({
                text: questionText,
                options: options,
                correctAnswer: correctIndex
            });
        });

        if (questions.length === 0) {
            this.showToast('Please add at least one question', 'error');
            return;
        }

        const quiz = {
            id: Date.now().toString(),
            title,
            description,
            category,
            difficulty,
            timeLimit: timeLimit ? parseInt(timeLimit) : null,
            questions,
            creatorId: this.currentUser.id,
            creatorName: this.currentUser.name,
            createdAt: new Date().toISOString()
        };

        const quizzes = this.storage.get('quizzes');
        quizzes.push(quiz);
        this.storage.set('quizzes', quizzes);

        this.showToast('Quiz created successfully!', 'success');
        this.navigate('quizzes');
    },

    // Quiz Listing
    renderQuizzes() {
        const quizzes = this.storage.get('quizzes');
        const grid = document.getElementById('quizGrid');

        if (quizzes.length === 0) {
            grid.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <i class="fas fa-folder-open"></i>
                    <h3>No Quizzes Available</h3>
                    <p>Be the first to create a quiz!</p>
                    <button class="btn btn-primary" style="margin-top: 1rem;" onclick="app.navigate('create')">
                        <i class="fas fa-plus"></i> Create Quiz
                    </button>
                </div>
            `;
            return;
        }

        this.filterQuizzes();
    },

    filterQuizzes() {
        let quizzes = this.storage.get('quizzes');
        const search = document.getElementById('searchQuizzes').value.toLowerCase();
        const category = document.getElementById('filterCategory').value;
        const sort = document.getElementById('sortQuizzes').value;

        if (search) {
            quizzes = quizzes.filter(q => 
                q.title.toLowerCase().includes(search) || 
                q.description.toLowerCase().includes(search)
            );
        }

        if (category) {
            quizzes = quizzes.filter(q => q.category === category);
        }

        switch(sort) {
            case 'oldest':
                quizzes.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
                break;
            case 'title':
                quizzes.sort((a, b) => a.title.localeCompare(b.title));
                break;
            case 'difficulty':
                const order = { easy: 1, medium: 2, hard: 3 };
                quizzes.sort((a, b) => order[a.difficulty] - order[b.difficulty]);
                break;
            default:
                quizzes.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        }

        const grid = document.getElementById('quizGrid');
        grid.innerHTML = quizzes.map(quiz => `
            <div class="quiz-card">
                <div class="quiz-card-header">
                    <h3>${quiz.title}</h3>
                    <span class="category">${quiz.category}</span>
                    <span class="difficulty-badge difficulty-${quiz.difficulty}">${quiz.difficulty}</span>
                </div>
                <div class="quiz-card-body">
                    <p>${quiz.description}</p>
                    <div class="quiz-meta">
                        <span><i class="fas fa-question-circle"></i> ${quiz.questions.length} questions</span>
                        <span><i class="fas fa-user"></i> ${quiz.creatorName}</span>
                    </div>
                    ${quiz.timeLimit ? `<span style="font-size: 0.85rem; color: var(--warning);"><i class="fas fa-clock"></i> ${quiz.timeLimit} min</span>` : ''}
                </div>
                <div class="quiz-card-footer">
                    <button class="btn btn-primary" onclick="app.startQuiz('${quiz.id}')">
                        <i class="fas fa-play"></i> Start Quiz
                    </button>
                </div>
            </div>
        `).join('');
    },

    // Quiz Taking
    startQuiz(quizId) {
        const quizzes = this.storage.get('quizzes');
        this.currentQuiz = quizzes.find(q => q.id === quizId);

        if (!this.currentQuiz) {
            this.showToast('Quiz not found', 'error');
            return;
        }

        this.currentQuestionIndex = 0;
        this.userAnswers = {};

        if (this.currentQuiz.timeLimit) {
            this.timeRemaining = this.currentQuiz.timeLimit * 60;
            document.getElementById('quizTimer').style.display = 'flex';
            this.startTimer();
        } else {
            document.getElementById('quizTimer').style.display = 'none';
        }

        this.navigate('take-quiz');
        this.renderQuestion();
    },

    startTimer() {
        if (this.timer) clearInterval(this.timer);
        this.timer = setInterval(() => {
            this.timeRemaining--;
            const minutes = Math.floor(this.timeRemaining / 60);
            const seconds = this.timeRemaining % 60;
            document.getElementById('timerDisplay').textContent = 
                `${minutes}:${seconds.toString().padStart(2, '0')}`;

            if (this.timeRemaining <= 0) {
                clearInterval(this.timer);
                this.showToast('Time is up!', 'error');
                this.finishQuiz();
            }
        }, 1000);
    },

    renderQuestion() {
        const quiz = this.currentQuiz;
        const question = quiz.questions[this.currentQuestionIndex];
        const total = quiz.questions.length;

        document.getElementById('questionCounter').textContent = 
            `Question ${this.currentQuestionIndex + 1} of ${total}`;
        document.getElementById('progressBar').style.width = 
            `${((this.currentQuestionIndex + 1) / total) * 100}%`;
        document.getElementById('questionText').textContent = question.text;

        const letters = ['A', 'B', 'C', 'D'];
        const grid = document.getElementById('answersGrid');
        grid.innerHTML = question.options.map((opt, index) => `
            <div class="answer-option ${this.userAnswers[this.currentQuestionIndex] === index ? 'selected' : ''}" 
                 onclick="app.selectAnswer(${index})">
                <div class="answer-letter">${letters[index]}</div>
                <span>${opt}</span>
            </div>
        `).join('');

        document.getElementById('prevBtn').disabled = this.currentQuestionIndex === 0;
        document.getElementById('nextBtn').innerHTML = 
            this.currentQuestionIndex === total - 1 
                ? 'Finish <i class="fas fa-check"></i>' 
                : 'Next <i class="fas fa-arrow-right"></i>';
    },

    selectAnswer(index) {
        this.userAnswers[this.currentQuestionIndex] = index;
        this.renderQuestion();
    },

    nextQuestion() {
        if (this.currentQuestionIndex < this.currentQuiz.questions.length - 1) {
            this.currentQuestionIndex++;
            this.renderQuestion();
        } else {
            this.finishQuiz();
        }
    },

    prevQuestion() {
        if (this.currentQuestionIndex > 0) {
            this.currentQuestionIndex--;
            this.renderQuestion();
        }
    },

    finishQuiz() {
        if (this.timer) clearInterval(this.timer);

        const quiz = this.currentQuiz;
        let correct = 0;
        const total = quiz.questions.length;

        quiz.questions.forEach((q, index) => {
            if (this.userAnswers[index] === q.correctAnswer) {
                correct++;
            }
        });

        const percentage = Math.round((correct / total) * 100);

        const attempts = this.storage.get('attempts');
        attempts.push({
            id: Date.now().toString(),
            userId: this.currentUser ? this.currentUser.id : 'guest',
            quizId: quiz.id,
            score: correct,
            total: total,
            percentage: percentage,
            answers: this.userAnswers,
            date: new Date().toISOString()
        });
        this.storage.set('attempts', attempts);

        this.navigate('results');
        document.getElementById('scoreCircle').style.setProperty('--score', percentage);
        document.getElementById('scorePercent').textContent = percentage + '%';
        document.getElementById('resultSubtitle').textContent = 
            `You scored ${correct} out of ${total}`;

        const passBadge = document.getElementById('passBadge');
        if (percentage >= 70) {
            passBadge.textContent = 'Pass';
            passBadge.className = 'pass-badge pass';
        } else {
            passBadge.textContent = 'Try Again';
            passBadge.className = 'pass-badge fail';
        }

        const details = document.getElementById('resultsDetails');
        details.innerHTML = quiz.questions.map((q, index) => {
            const userAnswer = this.userAnswers[index];
            const isCorrect = userAnswer === q.correctAnswer;
            const letters = ['A', 'B', 'C', 'D'];

            return `
                <div class="result-item">
                    <div class="result-question">${index + 1}. ${q.text}</div>
                    <div class="result-answer">
                        <span class="your-answer ${isCorrect ? 'correct' : ''}">
                            Your answer: ${userAnswer !== undefined ? letters[userAnswer] + ') ' + q.options[userAnswer] : 'Not answered'}
                        </span>
                        ${!isCorrect ? `
                            <span class="correct-answer">
                                Correct: ${letters[q.correctAnswer]}) ${q.options[q.correctAnswer]}
                            </span>
                        ` : ''}
                    </div>
                </div>
            `;
        }).join('');
    },

    retryQuiz() {
        if (this.currentQuiz) {
            this.startQuiz(this.currentQuiz.id);
        }
    },

    // Leaderboard
    renderLeaderboard() {
        const attempts = this.storage.get('attempts');
        const users = this.storage.get('users');

        const userStats = {};
        attempts.forEach(a => {
            if (!userStats[a.userId]) {
                const user = users.find(u => u.id === a.userId) || { name: 'Guest' };
                userStats[a.userId] = {
                    name: user.name,
                    quizzesTaken: 0,
                    totalScore: 0,
                    totalQuestions: 0
                };
            }
            userStats[a.userId].quizzesTaken++;
            userStats[a.userId].totalScore += a.score;
            userStats[a.userId].totalQuestions += a.total;
        });

        const sorted = Object.entries(userStats)
            .map(([id, stats]) => ({
                ...stats,
                avgScore: Math.round((stats.totalScore / stats.totalQuestions) * 100),
                totalPoints: stats.totalScore * 10
            }))
            .sort((a, b) => b.totalPoints - a.totalPoints);

        const tbody = document.getElementById('leaderboardBody');
        tbody.innerHTML = sorted.map((user, index) => `
            <tr>
                <td>
                    <div class="rank ${index < 3 ? 'rank-' + (index + 1) : 'rank-other'}">
                        ${index + 1}
                    </div>
                </td>
                <td><strong>${user.name}</strong></td>
                <td>${user.quizzesTaken}</td>
                <td>${user.avgScore}%</td>
                <td><strong style="color: var(--primary);">${user.totalPoints}</strong></td>
            </tr>
        `).join('');
    },

    // Stats
    updateStats() {
        const quizzes = this.storage.get('quizzes');
        const users = this.storage.get('users');
        const attempts = this.storage.get('attempts');

        document.getElementById('totalQuizzes').textContent = quizzes.length;
        document.getElementById('totalUsers').textContent = users.length || 1;
        document.getElementById('totalAttempts').textContent = attempts.length;
    },

    // Sample Data
    renderSampleQuizzes() {
        const quizzes = this.storage.get('quizzes');
        if (quizzes.length === 0) {
            const sampleQuizzes = [
                {
                    id: 'sample-1',
                    title: 'World Geography Basics',
                    description: 'Test your knowledge of world capitals, countries, and landmarks.',
                    category: 'Geography',
                    difficulty: 'easy',
                    timeLimit: 5,
                    questions: [
                        {
                            text: 'What is the capital of France?',
                            options: ['London', 'Paris', 'Berlin', 'Madrid'],
                            correctAnswer: 1
                        },
                        {
                            text: 'Which is the largest ocean?',
                            options: ['Atlantic', 'Indian', 'Pacific', 'Arctic'],
                            correctAnswer: 2
                        },
                        {
                            text: 'What is the smallest country in the world?',
                            options: ['Monaco', 'Vatican City', 'San Marino', 'Liechtenstein'],
                            correctAnswer: 1
                        }
                    ],
                    creatorId: 'system',
                    creatorName: 'QuizCraft Team',
                    createdAt: new Date().toISOString()
                },
                {
                    id: 'sample-2',
                    title: 'Science Fundamentals',
                    description: 'Basic science questions covering physics, chemistry, and biology.',
                    category: 'Science',
                    difficulty: 'medium',
                    timeLimit: 10,
                    questions: [
                        {
                            text: 'What is the chemical symbol for gold?',
                            options: ['Go', 'Gd', 'Au', 'Ag'],
                            correctAnswer: 2
                        },
                        {
                            text: 'What planet is known as the Red Planet?',
                            options: ['Venus', 'Jupiter', 'Mars', 'Saturn'],
                            correctAnswer: 2
                        },
                        {
                            text: 'What is the speed of light?',
                            options: ['300,000 km/s', '150,000 km/s', '1,000 km/s', '30,000 km/s'],
                            correctAnswer: 0
                        },
                        {
                            text: 'How many bones are in the adult human body?',
                            options: ['206', '216', '196', '186'],
                            correctAnswer: 0
                        }
                    ],
                    creatorId: 'system',
                    creatorName: 'QuizCraft Team',
                    createdAt: new Date(Date.now() - 86400000).toISOString()
                },
                {
                    id: 'sample-3',
                    title: 'Technology Trivia',
                    description: 'Test your knowledge of tech history, programming, and innovations.',
                    category: 'Technology',
                    difficulty: 'hard',
                    timeLimit: 15,
                    questions: [
                        {
                            text: 'Who founded Microsoft?',
                            options: ['Steve Jobs', 'Bill Gates', 'Mark Zuckerberg', 'Elon Musk'],
                            correctAnswer: 1
                        },
                        {
                            text: 'What does HTML stand for?',
                            options: ['Hyper Text Markup Language', 'High Tech Modern Language', 'Hyper Transfer Main Link', 'Home Tool Markup Language'],
                            correctAnswer: 0
                        },
                        {
                            text: 'In what year was the first iPhone released?',
                            options: ['2005', '2006', '2007', '2008'],
                            correctAnswer: 2
                        }
                    ],
                    creatorId: 'system',
                    creatorName: 'QuizCraft Team',
                    createdAt: new Date(Date.now() - 172800000).toISOString()
                }
            ];
            this.storage.set('quizzes', sampleQuizzes);
        }
    },

    // Toast notifications
    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            info: 'fa-info-circle'
        };

        toast.innerHTML = `
            <i class="fas ${icons[type]}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    },

    // Mobile menu
    toggleMobileMenu() {
        const navLinks = document.getElementById('navLinks');
        if (navLinks.style.display === 'flex') {
            navLinks.style.display = 'none';
        } else {
            navLinks.style.display = 'flex';
            navLinks.style.flexDirection = 'column';
            navLinks.style.position = 'absolute';
            navLinks.style.top = '100%';
            navLinks.style.left = '0';
            navLinks.style.right = '0';
            navLinks.style.background = 'var(--light)';
            navLinks.style.padding = '1rem';
            navLinks.style.boxShadow = 'var(--shadow)';
            navLinks.style.zIndex = '999';
        }
    }
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
