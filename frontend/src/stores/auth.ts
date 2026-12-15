import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { api } from '../api'
export const useAuthStore = defineStore('auth',()=>{
 const token=ref(localStorage.getItem('processlab_token')||'')
 const user=ref<any>(JSON.parse(localStorage.getItem('processlab_user')||'null'))
 const isAuthenticated=computed(()=>!!token.value)
 async function login(email:string,password:string){
  const {data}=await api.post('/auth/login',{email,password})
  token.value=data.token;user.value=data.user
  localStorage.setItem('processlab_token',data.token);localStorage.setItem('processlab_user',JSON.stringify(data.user))
 }
 function logout(){token.value='';user.value=null;localStorage.removeItem('processlab_token');localStorage.removeItem('processlab_user')}
 return {token,user,isAuthenticated,login,logout}
})
