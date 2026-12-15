import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from './stores/auth'
import LoginView from './views/LoginView.vue'
import DashboardView from './views/DashboardView.vue'
import ProjectView from './views/ProjectView.vue'
import TasksView from './views/TasksView.vue'
import UsersView from './views/UsersView.vue'
const router=createRouter({history:createWebHistory(),routes:[
 {path:'/login',component:LoginView,meta:{public:true}},
 {path:'/',component:DashboardView},
 {path:'/projects/:id',component:ProjectView},
 {path:'/tasks',component:TasksView},
 {path:'/users',component:UsersView,meta:{admin:true}},
]})
router.beforeEach(to=>{const auth=useAuthStore();if(!to.meta.public&&!auth.isAuthenticated)return '/login';if(to.meta.admin&&auth.user?.role!=='ADMIN')return '/';if(to.path==='/login'&&auth.isAuthenticated)return '/';})
export default router
