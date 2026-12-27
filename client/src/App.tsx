import { CATEGORIES, CITY_NAMES } from '../../shared/constants.ts'
import Footer from './components/Footer'
import Header from './components/Header'
import AuthProvider from './context/AuthProvider'
import { useAuth } from './context/AuthContext'
import { useRoute, type Route } from './hooks/useRoute'
import BuildingPage from './pages/BuildingPage'
import DashboardPage from './pages/DashboardPage'
import HandymanPage from './pages/HandymanPage'
import HandymenPage from './pages/HandymenPage'
import HomePage from './pages/HomePage'
import JobPage from './pages/JobPage'
import JobsPage from './pages/JobsPage'
import LoginPage from './pages/LoginPage'
import MyJobsPage from './pages/MyJobsPage'
import PostJobPage from './pages/PostJobPage'
import RegisterPage from './pages/RegisterPage'
import SavedPage from './pages/SavedPage'
import TrustPage from './pages/TrustPage'

function App() {
  const route = useRoute()
  return (
    <AuthProvider>
      <Header page={route.parts[0] ?? ''} />
      <main>
        <CurrentPage {...route} />
      </main>
      <Footer />
    </AuthProvider>
  )
}

function CurrentPage({ parts, query }: Route) {
  const { user } = useAuth()
  const [page, id] = parts
  const category = CATEGORIES.find((item) => item === query.get('category')) ?? ''
  const city = CITY_NAMES.find((item) => item === query.get('city')) ?? ''

  switch (page) {
    case undefined:
      return user?.role === 'handyman' ? <DashboardPage user={user} /> : <HomePage />
    case 'handymen':
      if (id) return <HandymanPage key={id} id={id} />
      if (user?.role === 'handyman') return <WrongRole text="Only customers can search for a handyman." />
      return (
        // A new key starts the page again when the search in the URL changes.
        <HandymenPage key={query.toString()} initialCategory={category} initialCity={city} />
      )
    case 'jobs':
      if (!user) return <LoginPage />
      if (id) return <JobPage key={id} id={id} user={user} />
      return user.role === 'handyman' ? <JobsPage /> : <WrongRole text="Only handymen can see the list of open jobs." />
    case 'my-jobs':
      return user ? <MyJobsPage /> : <LoginPage />
    case 'saved':
      if (!user) return <LoginPage />
      return user.role === 'customer' ? <SavedPage /> : <WrongRole text="Only customers can save handymen." />
    case 'building':
      if (!user) return <LoginPage />
      return user.role === 'customer' ? <BuildingPage user={user} /> : <WrongRole text="Only customers can join a building." />
    case 'post-job':
      if (!user) return <LoginPage />
      return (
        <PostJobPage
          key={query.toString()}
          handymanId={query.get('handyman')}
          issueId={query.get('issue')}
          initialTitle={query.get('title') ?? ''}
          initialCategory={category}
        />
      )
    case 'login':
      return <LoginPage />
    case 'register':
      return <RegisterPage />
    case 'trust':
      return <TrustPage />
    default:
      return <p className="page">This page does not exist. <a href="#/" className="link">Go to the start page</a></p>
  }
}

function WrongRole({ text }: { text: string }) {
  return <p className="page text-lg">{text} <a href="#/" className="link">Go to the start page</a></p>
}

export default App
